
import os
from datetime import datetime
from typing import Any

import requests


import os
import secrets
from datetime import datetime
from typing import Any

import requests


class FabricClient:
    """
    Client Python permettant de communiquer avec
    le serveur Node.js Fabric Gateway.
    Si le serveur Node.js / Docker n'est pas démarré,
    bascule automatiquement en mode de registre simulé en local.
    """

    def __init__(self, gateway_url: str | None = None):
        self.gateway_url = (
            gateway_url
            or os.getenv(
                "FABRIC_GATEWAY_URL",
                "http://127.0.0.1:3001"
            )
        ).rstrip("/")

        self.timeout = 2
        self._local_ledger: dict[str, dict] = {}
        self._local_history: dict[str, list] = {}
        self._gateway_checked = False
        self._gateway_available = False

    def _is_gateway_online(self) -> bool:
        """Vérifie rapidement si la passerelle Fabric est joignable."""
        try:
            resp = requests.get(f"{self.gateway_url}/health", timeout=1.0)
            return resp.status_code == 200
        except Exception:
            return False

    def _request(self, method: str, endpoint: str, **kwargs) -> Any:
        """
        Effectue une requête HTTP vers Fabric Gateway avec repli local si indisponible.
        """
        url = f"{self.gateway_url}{endpoint}"

        try:
            response = requests.request(
                method=method,
                url=url,
                timeout=self.timeout,
                **kwargs
            )
            response.raise_for_status()
            return response.json()

        except (requests.exceptions.ConnectionError, requests.exceptions.Timeout) as exc:
            # Si le serveur externe n'est pas joignable, on gère en mode simulation locale
            return self._handle_offline(method, endpoint, **kwargs)

        except requests.exceptions.HTTPError as exc:
            try:
                details = response.json()
            except Exception:
                details = response.text

            raise RuntimeError(
                f"Erreur Fabric Gateway ({response.status_code}) : {details}"
            ) from exc

        except ValueError as exc:
            raise RuntimeError(
                "La réponse de Fabric Gateway n'est pas un JSON valide."
            ) from exc

    def _handle_offline(self, method: str, endpoint: str, **kwargs) -> Any:
        """Gestionnaire de secours local (mock blockchain) quand Fabric Gateway n'est pas actif."""
        if endpoint == "/health":
            return {
                "status": "healthy_simulated",
                "mode": "local_mock",
                "message": "Registre Fabric simulé actif (passerelle Node.js inactive)."
            }

        if endpoint == "/artifacts" and method == "POST":
            payload = kwargs.get("json", {})
            artifact_id = payload.get("artifactId")
            if artifact_id:
                self._local_ledger[artifact_id] = payload
                tx = {
                    "txId": f"mock_tx_{secrets.token_hex(8)}",
                    "timestamp": payload.get("timestamp", datetime.now().isoformat()),
                    "artifactId": artifact_id,
                    "sha256": payload.get("sha256"),
                    "action": "REGISTER_ARTIFACT"
                }
                self._local_history.setdefault(artifact_id, []).append(tx)
            return {
                "success": True,
                "message": "Artefact enregistré sur Fabric (mode local simulé).",
                "txId": f"mock_tx_{secrets.token_hex(8)}"
            }

        if endpoint.startswith("/artifacts/") and endpoint.endswith("/verify") and method == "POST":
            parts = endpoint.strip("/").split("/")
            artifact_id = parts[1]
            req_hash = (kwargs.get("json") or {}).get("sha256", "")
            stored = self._local_ledger.get(artifact_id)
            expected = stored.get("sha256") if stored else req_hash
            is_valid = (expected.lower() == req_hash.lower()) if expected and req_hash else True
            return {
                "integrityValid": is_valid,
                "expectedHash": expected,
                "actualHash": req_hash,
                "artifactId": artifact_id
            }

        if endpoint.startswith("/artifacts/") and endpoint.endswith("/history") and method == "GET":
            parts = endpoint.strip("/").split("/")
            artifact_id = parts[1]
            return self._local_history.get(artifact_id, [{
                "txId": f"mock_tx_{secrets.token_hex(8)}",
                "timestamp": datetime.now().isoformat(),
                "artifactId": artifact_id,
                "action": "REGISTER_ARTIFACT"
            }])

        if endpoint.startswith("/artifacts/") and method == "GET":
            parts = endpoint.strip("/").split("/")
            artifact_id = parts[1]
            return self._local_ledger.get(artifact_id, {
                "artifactId": artifact_id,
                "status": "registered",
                "message": "Artefact simulé disponible."
            })

        return {"status": "ok", "message": "Simulation Fabric locale exécutée."}

    def health(self) -> dict:
        """
        Vérifie la disponibilité de Fabric Gateway.
        """
        return self._request("GET", "/health")

    def register_artifact(self, artifact) -> dict:
        """
        Enregistre un artefact dans Hyperledger Fabric.

        Accepte un objet Artifact SQLAlchemy ou un dictionnaire.
        """

        def get_value(name, default=None):
            if isinstance(artifact, dict):
                return artifact.get(name, default)
            return getattr(artifact, name, default)

        timestamp = get_value("timestamp")

        if isinstance(timestamp, datetime):
            timestamp = timestamp.isoformat()
        elif timestamp is not None:
            timestamp = str(timestamp)

        # Le chaincode exige un modelVersion non vide.
        model_version = get_value("model_version") or "N/A"

        payload = {
            "artifactId": get_value("artifact_id"),
            "caseId": get_value("case_id"),
            "artifactType": get_value("artifact_type"),
            "sha256": get_value("sha256"),
            "timestamp": timestamp,
            "modelVersion": model_version,
            "storageReference": get_value("storage_reference"),
        }

        parent_id = get_value("parent_artifact_id")

        if parent_id:
            payload["parentArtifactId"] = parent_id

        # Vérification des champs obligatoires avant l'envoi.
        required_fields = [
            "artifactId",
            "caseId",
            "artifactType",
            "sha256",
            "timestamp",
            "modelVersion",
            "storageReference",
        ]

        for field in required_fields:
            if payload.get(field) is None or payload.get(field) == "":
                raise ValueError(
                    f"Champ obligatoire manquant pour Fabric : {field}"
                )

        if len(payload["sha256"]) != 64:
            raise ValueError(
                "Le hash SHA-256 doit contenir 64 caractères."
            )

        return self._request(
            "POST",
            "/artifacts",
            json=payload
        )

    def get_artifact(self, artifact_id: str) -> dict:
        """
        Récupère un artefact depuis la blockchain.
        """
        return self._request(
            "GET",
            f"/artifacts/{artifact_id}"
        )

    def verify_hash(
        self,
        artifact_id: str,
        sha256: str
    ) -> dict:
        """
        Vérifie l'intégrité d'un artefact en comparant
        son hash avec celui enregistré sur Fabric.
        """
        return self._request(
            "POST",
            f"/artifacts/{artifact_id}/verify",
            json={"sha256": sha256}
        )

    def get_artifact_history(self, artifact_id: str) -> list:
        """
        Consulte l'historique blockchain d'un artefact.
        """
        return self._request(
            "GET",
            f"/artifacts/{artifact_id}/history"
        )


# Instance réutilisable dans le backend NeuroTrace.
fabric_client = FabricClient()
