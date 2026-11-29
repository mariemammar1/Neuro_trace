/**
 * NeuroTrace - Backend API Client
 * Interacts directly with FastAPI backend routes without modifications
 */

import { CONFIG } from "./config.js";

class ApiClient {
  constructor() {
    this.baseUrl = localStorage.getItem("neurotrace_api_base") || CONFIG.API_BASE_URL;
  }

  setBaseUrl(url) {
    this.baseUrl = url.replace(/\/$/, "");
    localStorage.setItem("neurotrace_api_base", this.baseUrl);
  }

  getBaseUrl() {
    return this.baseUrl;
  }

  getAuthToken() {
    return localStorage.getItem("neurotrace_token") || null;
  }

  setAuthToken(token) {
    if (token) {
      localStorage.setItem("neurotrace_token", token);
    } else {
      localStorage.removeItem("neurotrace_token");
    }
  }

  getAuthHeaders() {
    const token = this.getAuthToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  /**
   * Authentification: Inscription d'un nouvel utilisateur
   */
  async register(data) {
    const response = await fetch(`${this.baseUrl}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });
    const result = await this.handleResponse(response);
    if (result.token) {
      this.setAuthToken(result.token);
    }
    return result;
  }

  /**
   * Authentification: Connexion utilisateur
   */
  async login(credentials) {
    const response = await fetch(`${this.baseUrl}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(credentials)
    });
    const result = await this.handleResponse(response);
    if (result.token) {
      this.setAuthToken(result.token);
    }
    return result;
  }

  /**
   * Authentification: Déconnexion utilisateur
   */
  async logout() {
    const token = this.getAuthToken();
    try {
      if (token) {
        await fetch(`${this.baseUrl}/auth/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...this.getAuthHeaders()
          },
          body: JSON.stringify({ token })
        });
      }
    } finally {
      this.setAuthToken(null);
    }
    return { success: true };
  }

  /**
   * Authentification: Récupérer le profil connecté
   */
  async getMe() {
    const token = this.getAuthToken();
    if (!token) return null;

    const response = await fetch(`${this.baseUrl}/auth/me`, {
      method: "GET",
      headers: {
        ...this.getAuthHeaders()
      }
    });
    return await this.handleResponse(response);
  }

  // ── MetaMask / Web3 ───────────────────────────────────────────────────────

  /**
   * Étape 1 : demande un nonce au backend pour l'adresse wallet donnée
   */
  async metamaskNonce(walletAddress) {
    const response = await fetch(`${this.baseUrl}/auth/metamask/nonce`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet_address: walletAddress })
    });
    return await this.handleResponse(response);
  }

  /**
   * Étape 2 : envoie la signature et récupère le token de session
   */
  async metamaskVerify(walletAddress, signature) {
    const response = await fetch(`${this.baseUrl}/auth/metamask/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet_address: walletAddress, signature })
    });
    const result = await this.handleResponse(response);
    if (result.token) {
      this.setAuthToken(result.token);
    }
    return result;
  }

  /**
   * Health Check: tests FastAPI /health and /
   */
  async checkHealth() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(`${this.baseUrl}/health`, {
        method: "GET",
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return { isOnline: false, status: `HTTP ${response.status}`, error: "Réponse invalide" };
      }

      const data = await response.json();
      return { isOnline: true, status: data.status || "healthy", data };
    } catch (err) {
      return { isOnline: false, status: "offline", error: err.message };
    }
  }

  /**
   * 1. POST /upload
   * Sends MRI image file to backend for preprocessing and artifact registration.
   */
  async uploadImage(file) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${this.baseUrl}/upload`, {
      method: "POST",
      body: formData
    });

    const data = await this.handleResponse(response);
    return data;
  }

  async runWorkflow(file) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${this.baseUrl}/workflow`, {
      method: "POST",
      body: formData
    });

    const data = await this.handleResponse(response);
    return { ...data, case: this.normalizeCase(data.case) };
  }

  async listCases() {
    const response = await fetch(`${this.baseUrl}/cases`);
    const data = await this.handleResponse(response);
    return data.cases.map((item) => this.normalizeCase(item));
  }

  getCaseImageUrl(caseId, imageType) {
    return `${this.baseUrl}/cases/${encodeURIComponent(caseId)}/images/${encodeURIComponent(imageType)}`;
  }

  normalizeCase(caseData) {
    const imageTypes = {
      original: "original",
      processed: "processed",
      heatmap: "heatmap",
      gradcam: "gradcam"
    };
    const images = {};
    Object.keys(imageTypes).forEach((key) => {
      if (caseData.images && caseData.images[key]) {
        images[key] = this.getCaseImageUrl(caseData.case_id, imageTypes[key]);
      }
    });
    return { ...caseData, images };
  }

  /**
   * 2. POST /cases/{case_id}/analyze
   * Runs ResNet50 inference on the preprocessed image of the case.
   */
  async analyzeCase(caseId) {
    const response = await fetch(`${this.baseUrl}/cases/${encodeURIComponent(caseId)}/analyze`, {
      method: "POST"
    });

    return await this.handleResponse(response);
  }

  /**
   * 3. POST /cases/{case_id}/validate
   * Validates the AI prediction against medical thresholds.
   */
  async validateCase(caseId) {
    const response = await fetch(`${this.baseUrl}/cases/${encodeURIComponent(caseId)}/validate`, {
      method: "POST"
    });

    return await this.handleResponse(response);
  }

  /**
   * 4. POST /cases/{case_id}/explain
   * Generates Grad-CAM visual heatmaps and explanation overlay.
   */
  async explainCase(caseId) {
    const response = await fetch(`${this.baseUrl}/cases/${encodeURIComponent(caseId)}/explain`, {
      method: "POST"
    });

    return await this.handleResponse(response);
  }

  /**
   * 5. POST /cases/{case_id}/artifacts/{artifact_id}/verify
   * Cryptographic integrity verification against Hyperledger Fabric ledger.
   */
  async verifyArtifact(caseId, artifactId) {
    const response = await fetch(
      `${this.baseUrl}/cases/${encodeURIComponent(caseId)}/artifacts/${encodeURIComponent(artifactId)}/verify`,
      { method: "POST" }
    );

    return await this.handleResponse(response);
  }

  /**
   * 6. GET /cases/{case_id}/artifacts/{artifact_id}/history
   * Retrieves artifact audit trail from Hyperledger Fabric.
   */
  async getArtifactHistory(caseId, artifactId) {
    const response = await fetch(
      `${this.baseUrl}/cases/${encodeURIComponent(caseId)}/artifacts/${encodeURIComponent(artifactId)}/history`,
      { method: "GET" }
    );

    return await this.handleResponse(response);
  }

  /**
   * 7. GET /cases/{case_id}/provenance
   * Retrieves full DAG provenance tree for a case.
   */
  async getCaseProvenance(caseId) {
    const response = await fetch(
      `${this.baseUrl}/cases/${encodeURIComponent(caseId)}/provenance`,
      { method: "GET" }
    );

    return await this.handleResponse(response);
  }

  /**
   * Standard response handler extracting error details
   */
  async handleResponse(response) {
    let body;
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      body = await response.json();
    } else {
      body = { message: await response.text() };
    }

    if (!response.ok) {
      const errorMsg = body?.detail || body?.message || `Erreur serveur HTTP ${response.status}`;
      const error = new Error(typeof errorMsg === "string" ? errorMsg : JSON.stringify(errorMsg));
      error.status = response.status;
      error.data = body;
      throw error;
    }

    return body;
  }
}

export const API = new ApiClient();
