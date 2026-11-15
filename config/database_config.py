
import os

from dotenv import load_dotenv
from sqlalchemy import URL, create_engine

# Charger les variables du fichier .env
ROOT_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..")
)

load_dotenv(os.path.join(ROOT_DIR, ".env"))

# Récupérer les paramètres PostgreSQL
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_NAME = os.getenv("DB_NAME", "neurotrace_db")
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")

# ============================================================
# CONFIGURATION DE LA BASE DE DONNEES (POSTGRESQL OU SQLITE LOCAL)
# ============================================================

import socket

def check_socket(host: str, port: int, timeout: float = 0.3) -> bool:
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(timeout)
        sock.connect((host, port))
        sock.close()
        return True
    except Exception:
        return False

engine = None
use_sqlite = False

# Vérification rapide si le serveur PostgreSQL écoute sur le port configuré
pg_available = check_socket(DB_HOST, DB_PORT, timeout=0.2)

if pg_available and DB_USER and DB_PASSWORD:
    try:
        DATABASE_URL = URL.create(
            drivername="postgresql+psycopg",
            username=DB_USER,
            password=DB_PASSWORD,
            host=DB_HOST,
            port=DB_PORT,
            database=DB_NAME
        )
        pg_engine = create_engine(
            DATABASE_URL,
            pool_pre_ping=True,
            echo=False
        )
        with pg_engine.connect() as conn:
            pass
        engine = pg_engine
        print(f"[NeuroTrace] Base de données connectée : PostgreSQL ({DB_HOST}:{DB_PORT}/{DB_NAME})")
    except Exception as exc:
        print(f"[NeuroTrace] PostgreSQL indisponible ({exc}). Basculement vers SQLite.")
        use_sqlite = True
else:
    use_sqlite = True

if use_sqlite or engine is None:
    data_dir = os.path.join(ROOT_DIR, "data")
    os.makedirs(data_dir, exist_ok=True)
    sqlite_path = os.path.join(data_dir, "neurotrace.db")
    sqlite_url = f"sqlite:///{sqlite_path}"
    engine = create_engine(
        sqlite_url,
        echo=False
    )
    print(f"[NeuroTrace] Base de données locale active : SQLite ({sqlite_path})")
