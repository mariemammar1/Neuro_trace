#!/usr/bin/env python3
"""
NeuroTrace - Frontend Local Development Server & API Reverse Proxy
Permet de servir l'interface HTML5/CSS3/JS vanilla et de relayer
les requêtes vers l'API FastAPI (port 8000) sans aucun conflit CORS.

Usage:
    python frontend/serve.py
    python frontend/serve.py --port 3000
"""

import sys
import os
import argparse
from pathlib import Path
from http.server import HTTPServer, SimpleHTTPRequestHandler
import urllib.request
import urllib.error

FRONTEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = FRONTEND_DIR.parent
BACKEND_URL = "http://127.0.0.1:8000"


class NeuroTraceFrontendHandler(SimpleHTTPRequestHandler):
    """
    Gestionnaire HTTP servant les fichiers statiques du frontend
    et relayant les appels /upload, /cases, /health vers FastAPI.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND_DIR), **kwargs)

    def is_api_request(self) -> bool:
        path = self.path.split("?")[0]
        return (
            path in ("/health", "/upload", "/workflow")
            or path.startswith("/cases")
            or path.startswith("/api")
            or path.startswith("/auth")
        )

    def forward_to_backend(self, method: str):
        target_path = self.path
        if target_path.startswith("/api/"):
            target_path = target_path[4:]  # remove /api prefix if present

        target_url = f"{BACKEND_URL}{target_path}"
        headers = {k: v for k, v in self.headers.items() if k.lower() != "host"}

        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length) if content_length > 0 else None

        req = urllib.request.Request(
            target_url,
            data=body,
            headers=headers,
            method=method
        )

        try:
            timeout = 300 if target_path == "/workflow" else 30
            with urllib.request.urlopen(req, timeout=timeout) as response:
                resp_code = response.getcode()
                resp_headers = response.info()
                resp_data = response.read()

                self.send_response(resp_code)
                for header, value in resp_headers.items():
                    if header.lower() not in ("transfer-encoding", "content-length"):
                        self.send_header(header, value)
                self.send_header("Content-Length", str(len(resp_data)))
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(resp_data)

        except urllib.error.HTTPError as error:
            error_data = error.read()
            self.send_response(error.code)
            for header, value in error.headers.items():
                if header.lower() not in ("transfer-encoding", "content-length"):
                    self.send_header(header, value)
            self.send_header("Content-Length", str(len(error_data)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(error_data)

        except urllib.error.URLError as error:
            error_message = (
                f'{{"detail": "Backend NeuroTrace non joignable à l\'adresse {BACKEND_URL}. '
                f'Vérifiez que le serveur FastAPI est démarré (uvicorn api.main:app --reload)."}}'
            ).encode("utf-8")
            self.send_response(503)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(error_message)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(error_message)

    def do_GET(self):
        clean_path = self.path.split("?")[0]
        if self.is_api_request():
            self.forward_to_backend("GET")
        elif clean_path.startswith("/data/"):
            data_file = PROJECT_ROOT / clean_path.lstrip("/")
            if data_file.exists() and data_file.is_file():
                self.send_response(200)
                ext = data_file.suffix.lower()
                if ext == ".png":
                    self.send_header("Content-Type", "image/png")
                elif ext in (".jpg", ".jpeg"):
                    self.send_header("Content-Type", "image/jpeg")
                elif ext == ".json":
                    self.send_header("Content-Type", "application/json")
                else:
                    self.send_header("Content-Type", "application/octet-stream")
                data = data_file.read_bytes()
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(data)
            else:
                self.send_error(404, f"Fichier {clean_path} introuvable")
        else:
            super().do_GET()

    def do_POST(self):
        if self.is_api_request():
            self.forward_to_backend("POST")
        else:
            self.send_error(405, "Méthode non autorisée sur les fichiers statiques")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()


def run_server(port: int = 3000):
    server_address = ("127.0.0.1", port)
    httpd = HTTPServer(server_address, NeuroTraceFrontendHandler)
    print("\n" + "=" * 65)
    print("  🚀  NEUROTRACE — FRONTEND WEB INTERFACE")
    print("=" * 65)
    print(f"  Interface accessible sur : http://127.0.0.1:{port}")
    print(f"  Relais API vers backend  : {BACKEND_URL}")
    print("  Fichiers servis depuis   :", FRONTEND_DIR)
    print("=" * 65)
    print("  Appuyez sur Ctrl+C pour arrêter le serveur frontend.\n")

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nArrêt du serveur frontend NeuroTrace.")
        httpd.server_close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Serveur frontend NeuroTrace")
    parser.add_argument("--port", type=int, default=3000, help="Port d'écoute (défaut: 3000)")
    args = parser.parse_args()
    run_server(args.port)
