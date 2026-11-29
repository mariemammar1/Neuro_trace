"""
Tests unitaires et d'intégration pour le module d'authentification NeuroTrace.
Vérifie :
- Hachage et vérification de mots de passe (PBKDF2-HMAC-SHA256)
- Inscription (register)
- Connexion (login)
- Déconnexion (logout)
- Routes FastAPI /auth/register, /auth/login, /auth/logout, /auth/me
"""

import pytest
from uuid import uuid4

from api.main import (
    register,
    login,
    logout,
    me,
    metamask_nonce,
    metamask_verify,
    RegisterRequest,
    LoginRequest,
    LogoutRequest,
    MetaMaskNonceRequest,
    MetaMaskAuthRequest,
)
from neurotrace.security.auth import (
    hash_password,
    verify_password,
    register_user,
    authenticate_user,
    get_user_by_token,
    revoke_session,
    get_or_create_nonce,
    authenticate_wallet,
)
from neurotrace.storage.database import SessionLocal
from neurotrace.storage.models import User, UserSession


@pytest.fixture
def db_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def test_password_hashing():
    pwd = "SecretPassword123!"
    hashed = hash_password(pwd)

    assert hashed != pwd
    assert "$" in hashed
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword", hashed) is False
    assert verify_password("", hashed) is False

    with pytest.raises(ValueError):
        hash_password("123")  # Trop court


def test_register_and_authenticate_service(db_session):
    uid = uuid4().hex[:8]
    username = f"user_{uid}"
    email = f"user_{uid}@neurotrace.org"
    password = "SecurePassword2026"

    # Inscription
    user, token = register_user(
        db=db_session,
        username=username,
        email=email,
        password=password,
        full_name="Dr. Test Unit",
        role="radiologue"
    )

    assert user.id is not None
    assert user.username == username
    assert user.email == email
    assert user.role == "radiologue"
    assert token is not None

    # Authentification avec username
    auth_user, auth_token = authenticate_user(db_session, username, password)
    assert auth_user.id == user.id
    assert auth_token is not None

    # Authentification avec email
    auth_user_by_email, _ = authenticate_user(db_session, email, password)
    assert auth_user_by_email.id == user.id

    # Authentification avec mauvais mot de passe
    with pytest.raises(ValueError, match="incorrect"):
        authenticate_user(db_session, username, "bad_password")

    # Inscription en double username
    with pytest.raises(ValueError, match="déjà utilisé"):
        register_user(
            db=db_session,
            username=username,
            email=f"other_{uid}@neurotrace.org",
            password=password
        )

    # Inscription en double email
    with pytest.raises(ValueError, match="déjà associée"):
        register_user(
            db=db_session,
            username=f"other_user_{uid}",
            email=email,
            password=password
        )

    # Vérification session active
    fetched_user = get_user_by_token(db_session, auth_token)
    assert fetched_user is not None
    assert fetched_user.id == user.id

    # Révocation de session (logout)
    revoked = revoke_session(db_session, auth_token)
    assert revoked is True
    assert get_user_by_token(db_session, auth_token) is None


def test_api_auth_endpoints():
    uid = uuid4().hex[:8]
    username = f"dr_api_{uid}"
    email = f"dr_api_{uid}@neurotrace.ai"
    password = "SuperPassword123"

    # 1. Inscription via route register
    reg_req = RegisterRequest(
        username=username,
        email=email,
        password=password,
        full_name="Docteur API Test",
        role="medecin"
    )
    reg_res = register(reg_req)
    assert "token" in reg_res
    assert reg_res["user"]["username"] == username
    assert reg_res["user"]["email"] == email
    token = reg_res["token"]

    # 2. Consultation du profil connecté via route me
    me_res = me(current_user=reg_res["user"])
    assert me_res["user"]["username"] == username

    # 3. Connexion via route login
    login_req = LoginRequest(
        username=username,
        password=password
    )
    login_res = login(login_req)
    assert "token" in login_res
    assert login_res["user"]["username"] == username
    new_token = login_res["token"]

    # 4. Déconnexion via route logout
    logout_res = logout(
        request=LogoutRequest(token=new_token),
        authorization=f"Bearer {new_token}"
    )
    assert logout_res["success"] is True

    # 5. La session a bien été révoquée
    with SessionLocal() as db:
        user_after = get_user_by_token(db, new_token)
        assert user_after is None


def test_metamask_auth_flow(db_session):
    from eth_account import Account
    from eth_account.messages import encode_defunct
    from fastapi import HTTPException

    acct = Account.create()
    other_acct = Account.create()
    wallet = acct.address

    # 1. Demande de nonce via endpoint
    nonce_res = metamask_nonce(MetaMaskNonceRequest(wallet_address=wallet))
    assert "nonce" in nonce_res
    assert "message" in nonce_res
    message = nonce_res["message"]

    # 2. Tentative avec mauvaise signature (signée par un autre compte) -> 401
    bad_sig = other_acct.sign_message(encode_defunct(text=message)).signature.hex()
    with pytest.raises(HTTPException) as exc_info:
        metamask_verify(MetaMaskAuthRequest(wallet_address=wallet, signature=bad_sig))
    assert exc_info.value.status_code == 401

    # 3. Signature valide avec le bon portefeuille
    good_sig = acct.sign_message(encode_defunct(text=message)).signature.hex()
    auth_res = metamask_verify(MetaMaskAuthRequest(wallet_address=wallet, signature=good_sig))
    assert "token" in auth_res
    assert auth_res["user"]["wallet_address"] == wallet.lower()
    token = auth_res["token"]

    # 4. Le nonce a été consommé (protection anti-rejeu) -> deuxième essai refusé
    with pytest.raises(HTTPException) as exc_replay:
        metamask_verify(MetaMaskAuthRequest(wallet_address=wallet, signature=good_sig))
    assert exc_replay.value.status_code == 401

    # 5. Adresse invalide -> 400
    with pytest.raises(HTTPException) as exc_addr:
        metamask_nonce(MetaMaskNonceRequest(wallet_address="0xinvalid"))
    assert exc_addr.value.status_code == 400

    # 6. Nettoyage session & utilisateur test
    assert revoke_session(db_session, token) is True
    created_user = db_session.query(User).filter(User.wallet_address == wallet.lower()).first()
    if created_user:
        db_session.delete(created_user)
        db_session.commit()
