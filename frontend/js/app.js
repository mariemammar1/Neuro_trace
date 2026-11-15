/**
 * NeuroTrace - Application Orchestrator & Router
 * URL Hash Routing, State Binding, Periodic Telemetry & Lucide Icons
 */

import { API } from "./api.js";
import { Store } from "./store.js";
import { Modal } from "./components/modal.js";
import { Toast } from "./components/toast.js";

import { dashboardPage } from "./pages/dashboard.js";
import { analyzePage } from "./pages/analyze.js";
import { resultPage } from "./pages/result.js";
import { historyPage } from "./pages/history.js";
import { detailsPage } from "./pages/details.js";
import { blockchainPage } from "./pages/blockchain.js";
import { integrityPage } from "./pages/integrity.js";

class Application {
  constructor() {
    this.routes = {
      dashboard: dashboardPage,
      analyze: analyzePage,
      result: resultPage,
      history: historyPage,
      details: detailsPage,
      blockchain: blockchainPage,
      integrity: integrityPage
    };
    this.currentRoute = null;
    this.currentPageInstance = null;
  }

  async init() {
    this.initClock();
    this.initSidebar();
    this.initHeaderActions();
    this.initRouter();
    this.initConnectionMonitor();

    // Initial check
    await this.checkBackendConnection();
    if (Store.systemStatus.api) {
      try {
        Store.setCases(await API.listCases());
      } catch (error) {
        Toast.error(`Impossible de charger les analyses du backend : ${error.message}`);
      }
    }
  }

  initRouter() {
    const handleRoute = () => {
      let hash = window.location.hash.replace(/^#/, "").trim().toLowerCase();
      if (!hash || !this.routes[hash]) {
        hash = "dashboard";
      }

      this.navigateTo(hash);
    };

    window.addEventListener("hashchange", handleRoute);
    handleRoute();
  }

  navigateTo(routeName) {
    if (this.currentRoute === routeName && this.currentPageInstance) return;

    // Unmount previous page
    if (this.currentPageInstance && typeof this.currentPageInstance.unmount === "function") {
      this.currentPageInstance.unmount();
    }

    const page = this.routes[routeName];
    if (!page) return;

    this.currentRoute = routeName;
    this.currentPageInstance = page;

    // Update active nav link
    document.querySelectorAll(".nav-item").forEach((el) => {
      const target = el.getAttribute("href")?.replace(/^#/, "");
      el.classList.toggle("active", target === routeName);
    });

    // Update Header Title
    const titleEl = document.getElementById("header-view-title");
    const subEl = document.getElementById("header-view-subtitle");
    const titles = {
      dashboard: { title: "Tableau de Bord Médical", sub: "Vue d'ensemble des cas, des métriques d'IA et de l'état du système" },
      analyze: { title: "Nouvelle Analyse IRM", sub: "Téléversement, inférence ResNet50 et traçabilité" },
      result: { title: "Résultats & Diagnostic", sub: "Comparaison visuelle, scores de probabilités et explications Grad-CAM" },
      history: { title: "Registre des Cas", sub: "Historique et recherche multicritères des analyses" },
      details: { title: "Dossier Médical Détaillé", sub: "Inspection étape par étape de tous les artefacts" },
      blockchain: { title: "Traçabilité Hyperledger Fabric", sub: "Graphe de provenance cryptographique (DAG) et grand livre" },
      integrity: { title: "Vérification d'Intégrité", sub: "Laboratoire de preuve et duel d'empreintes SHA-256" }
    };

    if (titleEl && titles[routeName]) {
      titleEl.textContent = titles[routeName].title;
    }
    if (subEl && titles[routeName]) {
      subEl.textContent = titles[routeName].sub;
    }

    // Mount page into view container
    const viewContainer = document.getElementById("main-view");
    if (viewContainer) {
      viewContainer.innerHTML = "";
      page.mount(viewContainer);
    }

    // Refresh icons
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }

    // Scroll to top
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  initClock() {
    const clockEl = document.getElementById("header-clock-display");
    const update = () => {
      if (!clockEl) return;
      const now = new Date();
      const utcTime = now.toTimeString().split(" ")[0];
      const dateStr = now.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
      clockEl.innerHTML = `<i data-lucide="clock" style="font-size: 0.8rem;"></i> ${dateStr} &bull; ${utcTime} UTC`;
      if (window.lucide) window.lucide.createIcons({ root: clockEl });
    };
    update();
    setInterval(update, 1000);
  }

  initSidebar() {
    const toggleBtn = document.getElementById("btn-toggle-sidebar");
    const sidebar = document.querySelector(".app-sidebar");

    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener("click", () => {
        sidebar.classList.toggle("open");
      });

      // Close when clicking outside on mobile
      document.addEventListener("click", (e) => {
        if (sidebar.classList.contains("open") && !sidebar.contains(e.target) && !toggleBtn.contains(e.target)) {
          sidebar.classList.remove("open");
        }
      });
    }
  }

  initHeaderActions() {
    const settingsBtn = document.getElementById("btn-api-settings");
    if (settingsBtn) {
      settingsBtn.addEventListener("click", () => this.openSettingsModal());
    }
  }

  openSettingsModal() {
    const currentBase = API.getBaseUrl();
    const isOnline = Store.systemStatus.api;

    const content = `
      <div style="display: flex; flex-direction: column; gap: 1.25rem;">
        <div>
          <label class="form-label">URL de l'API Backend FastAPI :</label>
          <input type="text" id="settings-api-url-input" class="form-input" value="${currentBase}" style="width: 100%; margin-top: 0.35rem;" />
          <small style="color: var(--text-subtle); font-size: 0.74rem;">
            Par défaut : <code>http://127.0.0.1:8000</code>. Laissez vide si vous utilisez le proxy frontend.
          </small>
        </div>

        <div class="system-status-box">
          <div class="status-row">
            <span>État de la connexion API :</span>
            <span class="badge ${isOnline ? 'badge-accepted' : 'badge-rejected'}">
              <span class="badge-dot"></span> ${isOnline ? 'Connecté (Port 8000)' : 'Hors ligne'}
            </span>
          </div>
          <div class="status-row">
            <span>Contrat Hyperledger Fabric :</span>
            <span class="text-mono" style="font-size: 0.75rem;">artifact_contract (mychannel)</span>
          </div>
          <div class="status-row">
            <span>Base de données :</span>
            <span class="text-mono" style="font-size: 0.75rem;">neurotrace_db (PostgreSQL)</span>
          </div>
        </div>

        <div style="background: rgba(37,99,235,0.08); border: 1px solid rgba(37,99,235,0.25); border-radius: 8px; padding: 0.85rem; font-size: 0.78rem; color: var(--text-muted);">
          <strong>Démarrage du backend :</strong> Dans un terminal, lancez :<br>
          <code style="color: #38bdf8;">uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload</code>
        </div>
      </div>
    `;

    const footer = `
      <button class="btn btn-secondary btn-sm" id="btn-test-api-conn">
        <i data-lucide="refresh-cw"></i> Tester la Connexion
      </button>
      <button class="btn btn-primary btn-sm" id="btn-save-api-settings">
        Enregistrer
      </button>
    `;

    const modal = Modal.open({ title: "Configuration et Connectivité Backend", content, footer, maxWidth: "560px" });

    const saveBtn = modal.querySelector("#btn-save-api-settings");
    const testBtn = modal.querySelector("#btn-test-api-conn");
    const urlInput = modal.querySelector("#settings-api-url-input");

    saveBtn.addEventListener("click", () => {
      API.setBaseUrl(urlInput.value.trim());
      Toast.success("Adresse du backend mise à jour !");
      this.checkBackendConnection();
      Modal.close();
    });

    testBtn.addEventListener("click", async () => {
      testBtn.disabled = true;
      testBtn.innerHTML = `<i data-lucide="loader-2" class="spin"></i> Test...`;
      if (window.lucide) window.lucide.createIcons({ root: testBtn });

      const prev = API.getBaseUrl();
      API.setBaseUrl(urlInput.value.trim());
      const res = await API.checkHealth();
      API.setBaseUrl(prev);

      testBtn.disabled = false;
      testBtn.innerHTML = `<i data-lucide="refresh-cw"></i> Tester la Connexion`;
      if (window.lucide) window.lucide.createIcons({ root: testBtn });

      if (res.isOnline) {
        Toast.success("Connexion au backend FastAPI établie avec succès !");
      } else {
        Toast.error("Impossible de joindre le backend à cette adresse.");
      }
    });
  }

  initConnectionMonitor() {
    // Poll health every 8 seconds
    setInterval(() => this.checkBackendConnection(), 8000);
  }

  async checkBackendConnection() {
    const health = await API.checkHealth();

    Store.updateSystemStatus({
      api: health.isOnline,
      apiMessage: health.status
    });

    const badge = document.getElementById("header-api-status-badge");
    const text = document.getElementById("header-api-status-text");

    if (badge && text) {
      if (health.isOnline) {
        badge.className = "status-indicator online";
        text.textContent = "API Connectée (8000)";
      } else {
        badge.className = "status-indicator offline";
        text.textContent = "API Hors ligne";
      }
    }
  }
}

// Instantiate and start
const app = new Application();
document.addEventListener("DOMContentLoaded", () => app.init());
