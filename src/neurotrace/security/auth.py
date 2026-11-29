"""
NeuroTrace - Service d'authentification et de gestion des sessions utilisateurs.

Responsabilités :
- Hachage et vérification sécurisée des mots de passe (PBKDF2-HMAC-SHA256).
- Authentification Web3 via MetaMask (nonce + signature ECDSA).
- Gestion des inscriptions (register) et connexions (login).
- Génération et révocation de jetons de session (logout).
- Vérification des droits et profil utilisateur.
"""

import os
import re
import hmac
import hashlib
import secrets
from uuid import uuid4
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import or_

from neurotrace.storage.models import User, UserSession

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# ============================================================
# HELPERS MOT DE PASSE (conservés pour compatibilité)
# ============================================================

def hash_password(password: str) -> str:
    """Hache un mot de passe en utilisant PBKDF2-HMAC-SHA256 avec sel aléatoire."""
    if not password or len(password) < 6:
        raise ValueError("Le mot de passe doit contenir au moins 6 caractères.")

    salt = os.urandom(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        iterations=100_000
    )
    return f"{salt.hex()}${derived.hex()}"


def verify_password(password: str, hashed_password: str) -> bool:
    """Vérifie un mot de passe contre son empreinte PBKDF2 en temps constant."""
    if not password or not hashed_password or "$" not in hashed_password:
        return False

    try:
        salt_hex, hash_hex = hashed_password.split("$", 1)
        salt = bytes.fromhex(salt_hex)
        expected_hash = bytes.fromhex(hash_hex)

        derived = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            iterations=100_000
        )
        return hmac.compare_digest(derived, expected_hash)
    except Exception:
        return False


def generate_session_token() -> str:
    """Génère un jeton cryptographique aléatoire de 64 caractères hexadécimaux."""
    return secrets.token_hex(32)


# ============================================================
# METAMASK / WEB3 AUTH
# ============================================================

def _normalize_address(address: str) -> str:
    """Retourne l'adresse Ethereum en minuscules normalisées."""
    return address.strip().lower()


def get_or_create_nonce(db: Session, wallet_address: str) -> str:
    """
    Retourne le nonce à signer pour cette adresse.
    Crée un compte utilisateur si l'adresse est inconnue.
    """
    address = _normalize_address(wallet_address)
    if not re.fullmatch(r"0x[0-9a-f]{40}", address):
        raise ValueError("Adresse Ethereum invalide.")

    user = db.query(User).filter(User.wallet_address == address).first()
    nonce = secrets.token_hex(16)   # 32 chars hex

    if user is None:
        # Premier contact : créer un compte lié au wallet
        user = User(
            id=str(uuid4()),
            username=f"wallet_{address[2:8]}",   # wallet_abcdef
            email=f"{address[2:10]}@metamask.local",
            hashed_password=None,
            wallet_address=address,
            wallet_nonce=nonce,
            role="medecin",
            created_at=datetime.now(timezone.utc),
        )
        db.add(user)
    else:
        # Rafraîchir le nonce à chaque nouvelle demande (replay protection)
        user.wallet_nonce = nonce

    db.commit()
    return nonce


def authenticate_wallet(db: Session, wallet_address: str, signature: str) -> tuple[User, str]:
    """
    Vérifie la signature MetaMask (personal_sign) du nonce et crée une session.
    """
    address = _normalize_address(wallet_address)
    if not re.fullmatch(r"0x[0-9a-f]{40}", address):
        raise ValueError("Adresse Ethereum invalide.")

    if not signature or not signature.strip():
        raise ValueError("Signature MetaMask requise.")

    user = db.query(User).filter(User.wallet_address == address).first()
    if not user or not user.wallet_nonce:
        raise ValueError("Aucun nonce trouvé pour cette adresse. Redemandez un nonce.")

    message = f"NeuroTrace Authentication\nNonce: {user.wallet_nonce}"
    _verify_eth_signature(message, signature.strip(), address)

    # Invalider le nonce après vérification réussie (one-time use)
    user.wallet_nonce = None
    db.flush()

    token = generate_session_token()
    session = UserSession(
        token=token,
        user_id=user.id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(session)
    db.commit()
    db.refresh(user)

    return user, token


def _verify_eth_signature(message: str, signature: str, expected_address: str) -> None:
    """
    Vérifie une signature personal_sign Ethereum via eth_account.
    """
    try:
        from eth_account import Account
        from eth_account.messages import encode_defunct
    except ImportError as err:
        raise RuntimeError(
            "Le paquet 'eth-account' est requis pour vérifier les signatures MetaMask."
        ) from err

    try:
        msg = encode_defunct(text=message)
        recovered = Account.recover_message(msg, signature=signature).lower()
    except Exception as err:
        raise ValueError("Signature MetaMask malformée ou invalide.") from err

    if recovered != expected_address:
        raise ValueError("Signature invalide : l'adresse signataire ne correspond pas.")


# ============================================================
# HELPERS SESSION (inchangés)
# ============================================================

def register_user(
    db: Session,
    username: str,
    email: str,
    password: str,
    full_name: str | None = None,
    role: str = "medecin"
) -> tuple[User, str]:
    """Inscrit un nouvel utilisateur et démarre une session active."""
    username = username.strip()
    email = email.strip().lower()

    if not username or len(username) < 3:
        raise ValueError("Le nom d'utilisateur doit contenir au moins 3 caractères.")

    if not EMAIL_REGEX.match(email):
        raise ValueError("L'adresse e-mail n'est pas valide.")

    if not password or len(password) < 6:
        raise ValueError("Le mot de passe doit contenir au moins 6 caractères.")

    existing_user = db.query(User).filter(
        or_(User.username == username, User.email == email)
    ).first()

    if existing_user:
        if existing_user.username == username:
            raise ValueError(f"Le nom d'utilisateur '{username}' est déjà utilisé.")
        else:
            raise ValueError(f"L'adresse e-mail '{email}' est déjà associée à un compte.")

    user = User(
        id=str(uuid4()),
        username=username,
        email=email,
        hashed_password=hash_password(password),
        full_name=full_name.strip() if full_name else None,
        role=role.strip() if role else "medecin",
        created_at=datetime.now(timezone.utc)
    )
    db.add(user)
    db.flush()

    token = generate_session_token()
    session = UserSession(
        token=token,
        user_id=user.id,
        created_at=datetime.now(timezone.utc)
    )
    db.add(session)
    db.commit()
    db.refresh(user)

    return user, token


def authenticate_user(
    db: Session,
    identifier: str,
    password: str
) -> tuple[User, str]:
    """Authentifie un utilisateur par username ou email, et crée une session."""
    identifier = identifier.strip()
    if not identifier or not password:
        raise ValueError("Identifiant et mot de passe requis.")

    user = db.query(User).filter(
        or_(User.username == identifier, User.email == identifier.lower())
    ).first()

    if not user or not user.hashed_password or not verify_password(password, user.hashed_password):
        raise ValueError("Identifiant ou mot de passe incorrect.")

    token = generate_session_token()
    session = UserSession(
        token=token,
        user_id=user.id,
        created_at=datetime.now(timezone.utc)
    )
    db.add(session)
    db.commit()
    db.refresh(user)

    return user, token


def get_user_by_token(db: Session, token: str) -> User | None:
    """Récupère l'utilisateur associé à un jeton de session actif."""
    if not token:
        return None

    session = db.query(UserSession).filter(UserSession.token == token).first()
    if not session:
        return None

    return db.query(User).filter(User.id == session.user_id).first()


def revoke_session(db: Session, token: str) -> bool:
    """Révoque une session active (logout)."""
    if not token:
        return False

    session = db.query(UserSession).filter(UserSession.token == token).first()
    if not session:
        return False

    db.delete(session)
    db.commit()
    return True
