/**
 * NeuroTrace - Page Dashboard
 * Metrics, Distribution Charts, Recent Activity & Connectivity Monitor
 */

import { Store } from "../store.js";
import { CONFIG } from "../config.js";

class DashboardPage {
  constructor() {
    this.container = null;
    this.tumorChart = null;
    this.validationChart = null;
  }

  mount(container) {
    this.container = container;
    this.render();

    // Subscribe to store updates
    this.unsubscribe = Store.subscribe((event) => {
      if (event === "cases_updated" || event === "system_status_updated") {
        this.updateData();
      }
    });
  }

  unmount() {
    if (this.tumorChart) {
      this.tumorChart.destroy();
      this.tumorChart = null;
    }
    if (this.validationChart) {
      this.validationChart.destroy();
      this.validationChart = null;
    }
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  render() {
    const metrics = Store.getMetrics();
    const cases = Store.getCases();

    this.container.innerHTML = `
      <!-- Hero Banner -->
      <div class="dashboard-hero">
        <div class="flex items-center gap-3">
          <div class="brand-logo-icon" style="width: 36px; height: 36px;">
            <i data-lucide="shield-check"></i>
          </div>
          <span class="brand-badge">Plateforme Médicale Sécurisée</span>
        </div>
        <h1 style="margin-top: 0.85rem; font-size: 1.85rem;">NeuroTrace Intelligence & Traçabilité</h1>
        <p class="hero-subtitle">
          Intelligence artificielle et blockchain au service de la traçabilité des analyses IRM cérébrales.
          Classification ResNet50 multiclasse, explicabilité Grad-CAM et ancrage immuable sur Hyperledger Fabric.
        </p>
      </div>

      <!-- KPI Statistics Cards -->
      <div class="kpi-grid">
        <div class="nt-card kpi-card">
          <div class="kpi-header">
            <span class="kpi-label">Cas Analysés</span>
            <div class="kpi-icon-box kpi-icon-total">
              <i data-lucide="folder-git-2"></i>
            </div>
          </div>
          <div class="kpi-value" id="kpi-total-cases">${metrics.totalCases}</div>
          <div class="kpi-footer">
            <i data-lucide="activity" class="text-blue"></i>
            <span>Analyses IRM enregistrées</span>
          </div>
        </div>

        <div class="nt-card kpi-card">
          <div class="kpi-header">
            <span class="kpi-label">Prédictions Acceptées</span>
            <div class="kpi-icon-box kpi-icon-accepted">
              <i data-lucide="check-circle-2"></i>
            </div>
          </div>
          <div class="kpi-value text-emerald" id="kpi-accepted">${metrics.accepted}</div>
          <div class="kpi-footer">
            <span class="text-emerald">Confiance &ge; 80 %</span>
            <span>&bull; Validé cliniquement</span>
          </div>
        </div>

        <div class="nt-card kpi-card">
          <div class="kpi-header">
            <span class="kpi-label">Révision Requise</span>
            <div class="kpi-icon-box kpi-icon-review">
              <i data-lucide="alert-circle"></i>
            </div>
          </div>
          <div class="kpi-value text-amber" id="kpi-review">${metrics.review}</div>
          <div class="kpi-footer">
            <span class="text-amber">Confiance 50 - 80 %</span>
            <span>&bull; Avis médecin requis</span>
          </div>
        </div>

        <div class="nt-card kpi-card">
          <div class="kpi-header">
            <span class="kpi-label">Cas Rejetés</span>
            <div class="kpi-icon-box kpi-icon-rejected">
              <i data-lucide="x-circle"></i>
            </div>
          </div>
          <div class="kpi-value text-red" id="kpi-rejected">${metrics.rejected}</div>
          <div class="kpi-footer">
            <span class="text-red">Confiance &lt; 50 % ou altéré</span>
          </div>
        </div>

        <div class="nt-card kpi-card">
          <div class="kpi-header">
            <span class="kpi-label">Artefacts Scellés SHA-256</span>
            <div class="kpi-icon-box kpi-icon-artifacts">
              <i data-lucide="fingerprint"></i>
            </div>
          </div>
          <div class="kpi-value text-cyan" id="kpi-artifacts">${metrics.totalArtifacts}</div>
          <div class="kpi-footer">
            <i data-lucide="cpu" class="text-cyan"></i>
            <span>Hyperledger Fabric Ledger</span>
          </div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="charts-grid">
        <div class="nt-card">
          <div class="card-header">
            <div class="card-title-group">
              <div class="card-icon"><i data-lucide="pie-chart"></i></div>
              <div>
                <h3 class="card-title">Distribution des Pathologies Cérébrales</h3>
                <span class="card-subtitle">Répartition par classe de tumeur (Gliome, Méningiome, Hypophyse, Pas de Tumeur)</span>
              </div>
            </div>
          </div>
          <div class="card-body chart-card-body">
            <canvas id="tumor-distribution-chart"></canvas>
          </div>
        </div>

        <div class="nt-card">
          <div class="card-header">
            <div class="card-title-group">
              <div class="card-icon"><i data-lucide="bar-chart-3"></i></div>
              <div>
                <h3 class="card-title">Validation Clinique</h3>
                <span class="card-subtitle">Ratio d'acceptation automatique</span>
              </div>
            </div>
          </div>
          <div class="card-body chart-card-body">
            <canvas id="validation-rate-chart"></canvas>
          </div>
        </div>
      </div>

      <!-- Lower Grid: Recent Cases & System Monitor -->
      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 1.5rem;">
        <!-- Recent Cases Table -->
        <div class="nt-card">
          <div class="card-header">
            <div class="card-title-group">
              <div class="card-icon"><i data-lucide="history"></i></div>
              <div>
                <h3 class="card-title">Dernières Analyses IRM</h3>
                <span class="card-subtitle">Cas récemment traités par le pipeline IA & Blockchain</span>
              </div>
            </div>
            <a href="#history" class="btn btn-secondary btn-sm">
              Voir tout l'historique <i data-lucide="arrow-right"></i>
            </a>
          </div>
          <div class="card-body" style="padding: 0;">
            <div class="nt-table-wrapper" style="border: none; border-radius: 0;">
              <table class="nt-table">
                <thead>
                  <tr>
                    <th>Identifiant</th>
                    <th>Date</th>
                    <th>Diagnostic IA</th>
                    <th>Confiance</th>
                    <th>Statut</th>
                    <th style="text-align: right;">Action</th>
                  </tr>
                </thead>
                <tbody id="dashboard-recent-cases-tbody">
                  ${this.renderRecentCasesRows(cases.slice(0, 5))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Infrastructure & Services Monitor -->
        <div class="nt-card">
          <div class="card-header">
            <div class="card-title-group">
              <div class="card-icon"><i data-lucide="server"></i></div>
              <div>
                <h3 class="card-title">État de l'Infrastructure</h3>
                <span class="card-subtitle">Services backend, stockage et blockchain</span>
              </div>
            </div>
          </div>
          <div class="card-body" style="display: flex; flex-direction: column; gap: 1.25rem;">
            <div class="system-status-box">
              <div class="status-row">
                <span class="status-label">
                  <span class="status-indicator ${Store.systemStatus.api ? 'online' : 'offline'}" id="mon-api-ind"></span>
                  <strong>FastAPI Backend</strong>
                </span>
                <span class="text-mono" style="font-size: 0.76rem;" id="mon-api-text">
                  ${Store.systemStatus.api ? 'Actif (Port 8000)' : 'Hors ligne'}
                </span>
              </div>
              <p style="font-size: 0.74rem; color: var(--text-subtle); margin-top: 0.25rem;">
                Orchestrateur, ResNet50, Grad-CAM & Validation des règles cliniques.
              </p>
            </div>

            <div class="system-status-box">
              <div class="status-row">
                <span class="status-label">
                  <span class="status-indicator ${Store.systemStatus.postgres === 'online' ? 'online' : (Store.systemStatus.postgres === 'offline' ? 'offline' : 'warning')}" id="mon-db-ind"></span>
                  <strong>PostgreSQL Database</strong>
                </span>
                <span class="text-mono" style="font-size: 0.76rem;" id="mon-db-text">
                  ${Store.systemStatus.postgres === 'online' ? 'Connecté (5432)' : 'neurotrace_db'}
                </span>
              </div>
              <p style="font-size: 0.74rem; color: var(--text-subtle); margin-top: 0.25rem;">
                Stockage persistant des cas (cases) et des métadonnées d'artefacts (artifacts).
              </p>
            </div>

            <div class="system-status-box">
              <div class="status-row">
                <span class="status-label">
                  <span class="status-indicator ${Store.systemStatus.fabric === 'online' ? 'online' : (Store.systemStatus.fabric === 'offline' ? 'offline' : 'warning')}" id="mon-fabric-ind"></span>
                  <strong>Hyperledger Fabric</strong>
                </span>
                <span class="text-mono" style="font-size: 0.76rem;" id="mon-fabric-text">
                  ${Store.systemStatus.fabric === 'online' ? 'mychannel' : 'artifact_contract'}
                </span>
              </div>
              <p style="font-size: 0.74rem; color: var(--text-subtle); margin-top: 0.25rem;">
                Registre distribué immuable des empreintes SHA-256 et audit trail.
              </p>
            </div>

            <div style="background: rgba(6, 182, 212, 0.08); border: 1px solid rgba(6, 182, 212, 0.25); border-radius: 8px; padding: 0.85rem; font-size: 0.78rem; color: var(--text-muted);">
              <i data-lucide="info" class="text-cyan" style="vertical-align: middle; margin-right: 4px;"></i>
              <strong>Note d'architecture :</strong> Le frontend interagit exclusivement avec l'API FastAPI officielle (aucun accès direct aux bases internes).
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons({ root: this.container });
    this.initCharts(metrics);
  }

  renderRecentCasesRows(cases) {
    if (!cases || cases.length === 0) {
      return `<tr><td colspan="6" style="text-align: center; color: var(--text-subtle); padding: 2rem;">Aucun cas disponible.</td></tr>`;
    }

    return cases
      .map((c) => {
        const tumorMeta = CONFIG.TUMOR_CLASSES[c.predicted_class] || { label: c.predicted_class, badgeClass: "badge-tumor-glioma" };
        const statusClass = c.status === "Accepté" ? "badge-accepted" : (c.status === "Révision requise" ? "badge-review" : "badge-rejected");
        const formattedDate = new Date(c.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

        return `
          <tr>
            <td>
              <span class="text-mono" style="font-weight: 600; color: var(--text-main);">${c.case_id}</span>
              ${c.patient_pseudo_id ? `<br><small style="color: var(--text-dim); font-size: 0.72rem;">${c.patient_pseudo_id}</small>` : ''}
            </td>
            <td style="color: var(--text-muted); font-size: 0.82rem;">${formattedDate}</td>
            <td>
              <span class="badge ${tumorMeta.badgeClass}">
                ${tumorMeta.label}
              </span>
            </td>
            <td>
              <strong style="color: var(--text-main);">${c.confidence.toFixed(1)} %</strong>
            </td>
            <td>
              <span class="badge ${statusClass}">
                <span class="badge-dot"></span>
                ${c.status}
              </span>
            </td>
            <td style="text-align: right;">
              <a href="#result" data-case-id="${c.case_id}" class="btn btn-secondary btn-sm select-case-action" title="Consulter le résultat">
                <i data-lucide="external-link"></i> Résultat
              </a>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  initCharts(metrics) {
    if (typeof Chart === "undefined") {
      console.warn("Chart.js n'est pas encore chargé");
      return;
    }

    // 1. Tumor Distribution Doughnut
    const tumorCanvas = document.getElementById("tumor-distribution-chart");
    if (tumorCanvas) {
      const counts = metrics.classCounts;
      this.tumorChart = new Chart(tumorCanvas, {
        type: "doughnut",
        data: {
          labels: ["Gliome", "Méningiome", "Pas de Tumeur", "Hypophyse"],
          datasets: [
            {
              data: [counts.glioma, counts.meningioma, counts.notumor, counts.pituitary],
              backgroundColor: ["#a855f7", "#f97316", "#10b981", "#06b6d4"],
              borderColor: "#0d1527",
              borderWidth: 3,
              hoverOffset: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                color: "#94a3b8",
                boxWidth: 12,
                padding: 16,
                font: { family: "Inter", size: 12 }
              }
            }
          },
          cutout: "68%"
        }
      });
    }

    // 2. Clinical Validation Bar Chart
    const validationCanvas = document.getElementById("validation-rate-chart");
    if (validationCanvas) {
      this.validationChart = new Chart(validationCanvas, {
        type: "bar",
        data: {
          labels: ["Accepté", "Révision", "Rejeté"],
          datasets: [
            {
              label: "Nombre de cas",
              data: [metrics.accepted, metrics.review, metrics.rejected],
              backgroundColor: ["rgba(16, 185, 129, 0.7)", "rgba(245, 158, 11, 0.7)", "rgba(239, 68, 68, 0.7)"],
              borderColor: ["#10b981", "#f59e0b", "#ef4444"],
              borderWidth: 1.5,
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: "#94a3b8", font: { family: "Inter", size: 11 } }
            },
            y: {
              beginAtZero: true,
              grid: { color: "rgba(255, 255, 255, 0.05)" },
              ticks: { color: "#94a3b8", stepSize: 1 }
            }
          }
        }
      });
    }

    // Delegate row click
    this.container.querySelectorAll(".select-case-action").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const caseId = btn.getAttribute("data-case-id");
        if (caseId) Store.setCurrentCase(caseId);
      });
    });
  }

  updateData() {
    const metrics = Store.getMetrics();
    const cases = Store.getCases();

    const elTotal = document.getElementById("kpi-total-cases");
    if (elTotal) elTotal.textContent = metrics.totalCases;
    const elAcc = document.getElementById("kpi-accepted");
    if (elAcc) elAcc.textContent = metrics.accepted;
    const elRev = document.getElementById("kpi-review");
    if (elRev) elRev.textContent = metrics.review;
    const elRej = document.getElementById("kpi-rejected");
    if (elRej) elRej.textContent = metrics.rejected;
    const elArt = document.getElementById("kpi-artifacts");
    if (elArt) elArt.textContent = metrics.totalArtifacts;

    // Update table
    const tbody = document.getElementById("dashboard-recent-cases-tbody");
    if (tbody) {
      tbody.innerHTML = this.renderRecentCasesRows(cases.slice(0, 5));
      if (window.lucide) window.lucide.createIcons({ root: tbody });
      tbody.querySelectorAll(".select-case-action").forEach((btn) => {
        btn.addEventListener("click", () => {
          const caseId = btn.getAttribute("data-case-id");
          if (caseId) Store.setCurrentCase(caseId);
        });
      });
    }

    // Update charts
    if (this.tumorChart) {
      const counts = metrics.classCounts;
      this.tumorChart.data.datasets[0].data = [counts.glioma, counts.meningioma, counts.notumor, counts.pituitary];
      this.tumorChart.update();
    }
    if (this.validationChart) {
      this.validationChart.data.datasets[0].data = [metrics.accepted, metrics.review, metrics.rejected];
      this.validationChart.update();
    }

    // Update monitor indicators
    const apiInd = document.getElementById("mon-api-ind");
    const apiText = document.getElementById("mon-api-text");
    if (apiInd && apiText) {
      apiInd.className = `status-indicator ${Store.systemStatus.api ? 'online' : 'offline'}`;
      apiText.textContent = Store.systemStatus.api ? 'Actif (Port 8000)' : 'Hors ligne';
    }
  }
}

export const dashboardPage = new DashboardPage();
