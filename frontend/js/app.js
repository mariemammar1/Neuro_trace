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
    await this.initAuth();
    this.initConnectionMonitor();

    // Initial check
    await this.checkBackendConnection();
    await this.loadCasesIfAuthenticated();
  }

  async loadCasesIfAuthenticated() {
    if (!Store.isAuthenticated() || !API.getAuthToken()) return;
    if (!Store.systemStatus.api) {
      await this.checkBackendConnection();
    }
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

  applyTheme(mode) {
    const normalized = mode === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = normalized;
    localStorage.setItem("neurotrace_theme", normalized);

    const iconHtml = normalized === "dark"
      ? '<i data-lucide="sun" style="font-size:0.9rem;"></i>'
      : '<i data-lucide="moon" style="font-size:0.9rem;"></i>';

    const labelText = normalized === "dark" ? "Mode clair" : "Mode sombre";

    const headerThemeBtn = document.getElementById("btn-theme-toggle");
    if (headerThemeBtn) {
      headerThemeBtn.innerHTML = iconHtml;
      headerThemeBtn.title = labelText;
      if (window.lucide) window.lucide.createIcons({ root: headerThemeBtn });
    }

    const modalThemeBtn = document.getElementById("btn-modal-theme-toggle");
    if (modalThemeBtn) {
      modalThemeBtn.innerHTML = `${iconHtml} <span>${labelText}</span>`;
      if (window.lucide) window.lucide.createIcons({ root: modalThemeBtn });
    }
  }

  toggleTheme() {
    const current = document.documentElement.dataset.theme || "dark";
    this.applyTheme(current === "dark" ? "light" : "dark");
  }

  initHeaderActions() {
    const settingsBtn = document.getElementById("btn-api-settings");
    if (settingsBtn) {
      settingsBtn.addEventListener("click", () => this.openSettingsModal());
    }

    // ── Theme toggle ──────────────────────────────────────────────────────────
    const themeBtn = document.createElement("button");
    themeBtn.id = "btn-theme-toggle";
    themeBtn.type = "button";
    themeBtn.title = "Basculer thème clair / sombre";
    themeBtn.className = "btn btn-ghost btn-sm";
    themeBtn.style.cssText = "padding:0.35rem 0.65rem;margin-right:0.4rem;";

    const headerRight = document.querySelector(".header-right");
    if (headerRight) {
      const authWrapper = document.getElementById("auth-header-container");
      headerRight.insertBefore(themeBtn, authWrapper);
    }

    const savedTheme = localStorage.getItem("neurotrace_theme") || "dark";
    this.applyTheme(savedTheme);

    themeBtn.addEventListener("click", () => this.toggleTheme());
  }

  async initAuth() {
    const appEl = document.getElementById("app");
    if (appEl) appEl.style.display = "none";

    this.renderAuthHeader();

    Store.subscribe((event) => {
      if (event === "auth_changed") {
        this.renderAuthHeader();
        this._enforceAuthGuard();
      }
    });

    const token = API.getAuthToken();
    if (token) {
      try {
        const res = await API.getMe();
        if (res && res.user) {
          Store.setUser(res.user);
          return;
        }
      } catch (err) {
        console.warn("Session verification failed:", err);
      }
      API.setAuthToken(null);
      Store.setUser(null);
    } else {
      // Clear any stale cached user if token is missing and enforce login
      Store.setUser(null);
    }
  }

  _enforceAuthGuard() {
    const app = document.getElementById("app");
    const authed = Store.isAuthenticated() && !!API.getAuthToken();

    if (!authed) {
      if (app) app.style.display = "none";
      Store.setCases([]);
      if (window.location.hash && window.location.hash !== "#dashboard") {
        window.location.hash = "#dashboard";
      }
      if (!document.getElementById("metamask-auth-box")) {
        this.openAuthModal();
      }
    } else {
      if (app) app.style.display = "flex";
      const existing = document.getElementById("active-modal-backdrop");
      if (existing && document.getElementById("metamask-auth-box")) {
        Modal.close();
      }
      this.loadCasesIfAuthenticated();
    }
  }

  renderAuthHeader() {
    const container = document.getElementById("auth-header-container");
    if (!container) return;

    const user = Store.getUser();
    if (user) {
      const displayIdentity = user.wallet_address
        ? `${user.wallet_address.slice(0, 6)}…${user.wallet_address.slice(-4)}`
        : (user.full_name || user.username);

      container.innerHTML = `
        <div class="auth-user-pill" title="${user.wallet_address || user.username}">
          <i data-lucide="wallet" style="font-size: 0.9rem;"></i>
          <span class="auth-user-name text-mono">${displayIdentity}</span>
          <span class="auth-role-badge">${user.role || "Médecin"}</span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-auth-logout" title="Se déconnecter" style="padding: 0.35rem 0.65rem;">
          <i data-lucide="log-out"></i> Déconnexion
        </button>
      `;

      const logoutBtn = container.querySelector("#btn-auth-logout");
      if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
          try {
            await API.logout();
          } catch (e) {
            console.warn("Logout warning:", e);
          } finally {
            API.setAuthToken(null);
            Store.setUser(null);
            Toast.info("Vous avez été déconnecté.");
          }
        });
      }
    } else {
      container.innerHTML = `
        <button type="button" class="btn btn-secondary btn-sm" id="btn-auth-open-modal">
          <i data-lucide="wallet"></i> Connexion MetaMask
        </button>
      `;

      const openBtn = container.querySelector("#btn-auth-open-modal");
      if (openBtn) {
        openBtn.addEventListener("click", () => this.openAuthModal());
      }
    }

    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons({ root: container });
    }
  }

  openAuthModal() {
    const currentTheme = document.documentElement.dataset.theme || "dark";
    const themeIcon = currentTheme === "dark" ? "sun" : "moon";
    const themeLabel = currentTheme === "dark" ? "Mode clair" : "Mode sombre";

    const modal = Modal.open({
      title: "Connexion NeuroTrace",
      closable: false,
      content: `
        <div class="metamask-auth-wrapper" id="metamask-auth-box">
          <div class="metamask-logo-row">
            <svg width="56" height="56" viewBox="0 0 318 318" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M274.1 35.5L174.6 109.4l19-45.1L274.1 35.5z" fill="#E2761B" stroke="#E2761B" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M44 35.5l98.6 74.6-18.1-45.8L44 35.5zM238.3 206.8l-26.5 40.6 56.7 15.6 16.3-55.4-46.5-.8zM33.4 207.6L49.6 263l56.7-15.6-26.5-40.6-46.4.8z" fill="#E4761B" stroke="#E4761B" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M103.6 138.2L87.8 162.1l56.3 2.5-2-60.5-38.5 34.1zM214.5 138.2l-39-34.8-1.3 61.2 56.2-2.5-15.9-23.9zM106.3 247.4l33.8-16.5-29.2-22.7-4.6 39.2zM178 230.9l33.9 16.5-4.7-39.2-29.2 22.7z" fill="#E4761B" stroke="#E4761B" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <div>
              <div style="font-size:1.1rem;font-weight:700;color:var(--text-main);">MetaMask</div>
              <div style="font-size:0.8rem;color:var(--text-muted);">Authentification Web3 sécurisée</div>
            </div>
          </div>

          <p style="text-align:center;color:var(--text-muted);font-size:0.88rem;margin:1rem 0 1.5rem;">
            Connectez votre portefeuille Ethereum pour accéder au tableau de bord NeuroTrace.<br>
            Aucun mot de passe requis.
          </p>

          <button type="button" id="btn-metamask-connect" class="btn btn-primary" style="width:100%;justify-content:center;gap:0.6rem;font-size:1rem;padding:0.75rem 1rem;">
            <i data-lucide="wallet" style="font-size:1.1rem;"></i>
            Se connecter avec MetaMask
          </button>

          <div id="metamask-status" style="margin-top:1rem;text-align:center;font-size:0.82rem;color:var(--text-muted);min-height:1.5rem;"></div>

          <div style="margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
            <span style="font-size:0.74rem;color:var(--text-dim);">
              <i data-lucide="shield-check" style="font-size:0.8rem;vertical-align:middle;"></i>
              Clé privée locale uniquement
            </span>
            <button type="button" id="btn-modal-theme-toggle" class="btn btn-ghost btn-sm" style="padding:0.25rem 0.6rem;font-size:0.78rem;">
              <i data-lucide="${themeIcon}" style="font-size:0.85rem;"></i> <span>${themeLabel}</span>
            </button>
          </div>
        </div>
      `,
      maxWidth: "430px"
    });

    if (window.lucide) window.lucide.createIcons({ root: modal });

    const modalThemeBtn = modal.querySelector("#btn-modal-theme-toggle");
    if (modalThemeBtn) {
      modalThemeBtn.addEventListener("click", () => this.toggleTheme());
    }

    const connectBtn = modal.querySelector("#btn-metamask-connect");
    const statusEl   = modal.querySelector("#metamask-status");

    const setStatus = (msg, color = "var(--text-muted)") => {
      if (statusEl) { statusEl.textContent = msg; statusEl.style.color = color; }
    };

    if (connectBtn) {
      connectBtn.addEventListener("click", async () => {
        // 1. Vérifier MetaMask
        if (!window.ethereum) {
          setStatus("⚠️ MetaMask non détecté. Installez l'extension MetaMask dans votre navigateur.", "var(--color-warning)");
          return;
        }

        connectBtn.disabled = true;
        connectBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Connexion en cours...';
        if (window.lucide) window.lucide.createIcons({ root: connectBtn });
        setStatus("Demande d'accès au portefeuille MetaMask...");

        try {
          // 2. Demander les comptes MetaMask
          const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
          if (!accounts || accounts.length === 0) throw new Error("Aucun compte MetaMask sélectionné.");
          const walletAddress = accounts[0].toLowerCase();
          setStatus(`Portefeuille : ${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`);

          // 3. Obtenir le nonce du backend
          const { message } = await API.metamaskNonce(walletAddress);
          setStatus("Veuillez signer le message dans MetaMask...");

          // 4. Signer le message avec MetaMask (personal_sign)
          const signature = await window.ethereum.request({
            method: "personal_sign",
            params: [message, walletAddress]
          });

          setStatus("Vérification cryptographique...");

          // 5. Vérifier côté backend et créer session
          const result = await API.metamaskVerify(walletAddress, signature);
          Store.setUser(result.user);
          Toast.success(`Connecté avec ${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)} !`);

        } catch (err) {
          const msg = err?.code === 4001
            ? "Connexion ou signature refusée dans MetaMask."
            : (err?.message || "Erreur d'authentification MetaMask.");
          setStatus(`❌ ${msg}`, "var(--color-danger)");
          connectBtn.disabled = false;
          connectBtn.innerHTML = '<i data-lucide="wallet" style="font-size:1.1rem;"></i> Se connecter avec MetaMask';
          if (window.lucide) window.lucide.createIcons({ root: connectBtn });
        }
      });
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
