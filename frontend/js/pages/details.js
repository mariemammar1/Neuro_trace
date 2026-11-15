/**
 * NeuroTrace - Page Détails d'un Cas
 * Deep Step-by-Step Inspection of MRI Cases, Artifacts and Audit Trail
 */

import { Store } from "../store.js";
import { CONFIG } from "../config.js";
import { Modal } from "../components/modal.js";

class DetailsPage {
  constructor() {
    this.container = null;
    this.activeTab = "stage1"; // 'stage1'..'stage6'
  }

  mount(container) {
    this.container = container;
    this.render();

    this.unsubscribe = Store.subscribe((event) => {
      if (event === "case_selected" || event === "cases_updated") {
        this.render();
      }
    });
  }

  unmount() {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  render() {
    const currentCase = Store.getCurrentCase();

    if (!currentCase) {
      this.container.innerHTML = `
        <div class="nt-card" style="padding: 3rem; text-align: center;">
          <p>Aucun cas sélectionné.</p>
        </div>
      `;
      return;
    }

    const tumorMeta = CONFIG.TUMOR_CLASSES[currentCase.predicted_class] || { label: currentCase.predicted_class, color: "#2563eb" };
    const statusClass = currentCase.status === "Accepté" ? "badge-accepted" : (currentCase.status === "Révision requise" ? "badge-review" : "badge-rejected");
    const images = currentCase.images || {};

    this.container.innerHTML = `
      <!-- Case Meta Header -->
      <div class="dashboard-hero" style="padding: 1.5rem 2rem; margin-bottom: 1.5rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
          <div>
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <h2>Dossier d'Analyse : <span class="text-mono text-cyan">${currentCase.case_id}</span></h2>
              <span class="badge ${statusClass}">
                <span class="badge-dot"></span> ${currentCase.status}
              </span>
            </div>
            <p class="hero-subtitle" style="font-size: 0.85rem; margin-top: 0.2rem;">
              Identifiant Anonymisé : <strong style="color: #fff;">${currentCase.patient_pseudo_id || 'NT-AUTO'}</strong> &bull; Diagnostic : <strong style="color: ${tumorMeta.color};">${tumorMeta.label}</strong> (${(currentCase.confidence || 0).toFixed(1)}%)
            </p>
          </div>

          <div style="display: flex; gap: 0.75rem; align-items: center;">
            <select id="details-case-switcher" class="form-input" style="padding: 0.5rem 0.85rem; font-size: 0.82rem;">
              ${Store.getCases().map(c => `
                <option value="${c.case_id}" ${c.case_id === currentCase.case_id ? "selected" : ""}>
                  ${c.case_id} - ${c.predicted_class}
                </option>
              `).join("")}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-inspect-raw-case">
              <i data-lucide="code"></i> JSON Complet
            </button>
          </div>
        </div>
      </div>

      <!-- Stage Navigation Tabs -->
      <div class="nt-card" style="padding: 0.5rem; margin-bottom: 1.5rem;">
        <div class="image-deck-tabs" style="border: none; background: transparent;">
          <button type="button" class="deck-tab-btn ${this.activeTab === 'stage1' ? 'active' : ''}" data-tab="stage1">
            <i data-lucide="file-image"></i> 1. Données Brutes
          </button>
          <button type="button" class="deck-tab-btn ${this.activeTab === 'stage2' ? 'active' : ''}" data-tab="stage2">
            <i data-lucide="crop"></i> 2. Prétraitement
          </button>
          <button type="button" class="deck-tab-btn ${this.activeTab === 'stage3' ? 'active' : ''}" data-tab="stage3">
            <i data-lucide="cpu"></i> 3. Inférence IA
          </button>
          <button type="button" class="deck-tab-btn ${this.activeTab === 'stage4' ? 'active' : ''}" data-tab="stage4">
            <i data-lucide="clipboard-check"></i> 4. Validation
          </button>
          <button type="button" class="deck-tab-btn ${this.activeTab === 'stage5' ? 'active' : ''}" data-tab="stage5">
            <i data-lucide="flame"></i> 5. Grad-CAM
          </button>
          <button type="button" class="deck-tab-btn ${this.activeTab === 'stage6' ? 'active' : ''}" data-tab="stage6">
            <i data-lucide="shield-check"></i> 6. Traçabilité Blockchain
          </button>
        </div>
      </div>

      <!-- Tab Content Area -->
      <div id="details-tab-content">
        ${this.renderTabContent(currentCase)}
      </div>
    `;

    if (window.lucide) window.lucide.createIcons({ root: this.container });
    this.bindEvents(currentCase);
  }

  renderTabContent(c) {
    const images = c.images || {};
    const artifacts = c.artifacts || [];

    switch (this.activeTab) {
      case "stage1": {
        const art = artifacts.find(a => a.artifact_type === "image_originale") || artifacts[0] || {};
        return `
          <div class="nt-card" style="padding: 2rem;">
            <h3 class="card-title" style="margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="file-image" class="text-cyan"></i> Étape 1 : Image IRM Originale & Données Patient
            </h3>
            <div style="display: grid; grid-template-columns: 350px 1fr; gap: 2rem;">
              <div style="background: #000; border-radius: var(--radius-lg); border: 1px solid var(--border-subtle); overflow: hidden; height: 320px; display: flex; align-items: center; justify-content: center;">
                ${images.original ? `<img src="${images.original}" alt="Originale" style="max-width: 100%; max-height: 100%; object-fit: contain;" />` : "Image indisponible"}
              </div>
              <div style="display: flex; flex-direction: column; gap: 1rem;">
                <div class="system-status-box">
                  <div class="status-row"><span>Identifiant du cas :</span><strong class="text-mono">${c.case_id}</strong></div>
                  <div class="status-row"><span>Pseudonyme patient :</span><strong class="text-mono">${c.patient_pseudo_id || 'NT-ANON'}</strong></div>
                  <div class="status-row"><span>Horodatage UTC :</span><span class="text-mono">${c.created_at || 'N/A'}</span></div>
                  <div class="status-row"><span>Format :</span><span>Image Médicale IRM (JPG / PNG)</span></div>
                </div>
                <div class="hash-duel-card">
                  <span style="font-size: 0.82rem; font-weight: 600; color: #fff;">Empreinte Cryptographique SHA-256 de l'image source :</span>
                  <div class="hash-duel-box text-cyan">${art.sha256 || 'Empreinte indisponible'}</div>
                  <small style="color: var(--text-dim); font-size: 0.72rem;">Artefact ID: ${art.artifact_id || 'N/A'}</small>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      case "stage2": {
        const art = artifacts.find(a => a.artifact_type === "image_pretraitee") || {};
        return `
          <div class="nt-card" style="padding: 2rem;">
            <h3 class="card-title" style="margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="crop" class="text-cyan"></i> Étape 2 : Prétraitement et Normalisation Numérique
            </h3>
            <div style="display: grid; grid-template-columns: 350px 1fr; gap: 2rem;">
              <div style="background: #000; border-radius: var(--radius-lg); border: 1px solid var(--border-subtle); overflow: hidden; height: 320px; display: flex; align-items: center; justify-content: center;">
                ${images.processed ? `<img src="${images.processed}" alt="Prétraitée" style="max-width: 100%; max-height: 100%; object-fit: contain;" />` : "Image indisponible"}
              </div>
              <div style="display: flex; flex-direction: column; gap: 1rem;">
                <div class="system-status-box">
                  <div class="status-row"><span>Résolution normalisée :</span><strong class="text-mono">224 &times; 224 pixels</strong></div>
                  <div class="status-row"><span>Espace colorimétrique :</span><strong>RGB (3 canaux)</strong></div>
                  <div class="status-row"><span>Format de sortie :</span><strong>PNG haute fidélité sans perte</strong></div>
                  <div class="status-row"><span>Parent Artifact ID :</span><span class="text-mono" style="font-size: 0.72rem;">${art.parent_artifact_id || 'N/A'}</span></div>
                </div>
                <div class="hash-duel-card">
                  <span style="font-size: 0.82rem; font-weight: 600; color: #fff;">Empreinte SHA-256 de l'image prétraitée :</span>
                  <div class="hash-duel-box text-cyan">${art.sha256 || 'Empreinte indisponible'}</div>
                  <small style="color: var(--text-dim); font-size: 0.72rem;">Artefact ID: ${art.artifact_id || 'N/A'}</small>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      case "stage3": {
        const art = artifacts.find(a => a.artifact_type === "prediction_ia") || {};
        return `
          <div class="nt-card" style="padding: 2rem;">
            <h3 class="card-title" style="margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="cpu" class="text-cyan"></i> Étape 3 : Inférence du Réseau de Neurones ResNet50
            </h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem;">
              <div class="system-status-box">
                <div class="status-row"><span>Classe Prédite :</span><strong class="text-cyan" style="font-size: 1.1rem;">${c.predicted_class}</strong></div>
                <div class="status-row"><span>Indice de Confiance :</span><strong>${(c.confidence || 0).toFixed(2)} %</strong></div>
                <div class="status-row"><span>Modèle :</span><span class="text-mono" style="font-size: 0.75rem;">${c.model_id || 'ResNet50'}</span></div>
                <div class="status-row"><span>Framework :</span><span>PyTorch & Torchvision</span></div>
              </div>
              <div class="hash-duel-card">
                <span style="font-size: 0.82rem; font-weight: 600; color: #fff;">Empreinte SHA-256 du JSON de Prédiction :</span>
                <div class="hash-duel-box text-cyan">${art.sha256 || 'Empreinte indisponible'}</div>
                <small style="color: var(--text-dim); font-size: 0.72rem;">Artefact ID: ${art.artifact_id || 'N/A'}</small>
              </div>
            </div>
          </div>
        `;
      }

      case "stage4": {
        const art = artifacts.find(a => a.artifact_type === "validation_ia") || {};
        return `
          <div class="nt-card" style="padding: 2rem;">
            <h3 class="card-title" style="margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="clipboard-check" class="text-cyan"></i> Étape 4 : Validation des Règles Cliniques
            </h3>
            <div class="system-status-box" style="margin-bottom: 1.5rem;">
              <div class="status-row"><span>Décision de validation :</span><strong>${c.status}</strong></div>
              <div class="status-row"><span>Statut booléen :</span><span class="text-mono">${c.is_valid ? 'True (Valide)' : 'False (Révision requise)'}</span></div>
              <div class="status-row"><span>Seuils appliqués :</span><span>Acceptation &ge; 80%, Révision 50-80%, Rejet &lt; 50%</span></div>
            </div>
            <div class="hash-duel-card">
              <span style="font-size: 0.82rem; font-weight: 600; color: #fff;">Empreinte SHA-256 du Certificat de Validation :</span>
              <div class="hash-duel-box text-cyan">${art.sha256 || 'Empreinte indisponible'}</div>
            </div>
          </div>
        `;
      }

      case "stage5": {
        return `
          <div class="nt-card" style="padding: 2rem;">
            <h3 class="card-title" style="margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="flame" class="text-cyan"></i> Étape 5 : Explicabilité Visuelle Grad-CAM
            </h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem;">
              <div style="background: #000; border-radius: var(--radius-lg); border: 1px solid var(--border-subtle); overflow: hidden; height: 320px; display: flex; align-items: center; justify-content: center;">
                ${images.heatmap ? `<img src="${images.heatmap}" alt="Heatmap" style="max-width: 100%; max-height: 100%; object-fit: contain;" />` : "Heatmap indisponible"}
              </div>
              <div style="background: #000; border-radius: var(--radius-lg); border: 1px solid var(--border-subtle); overflow: hidden; height: 320px; display: flex; align-items: center; justify-content: center;">
                ${images.gradcam ? `<img src="${images.gradcam}" alt="Overlay" style="max-width: 100%; max-height: 100%; object-fit: contain;" />` : "Overlay indisponible"}
              </div>
            </div>
          </div>
        `;
      }

      case "stage6": {
        return `
          <div class="nt-card" style="padding: 2rem;">
            <h3 class="card-title" style="margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
              <i data-lucide="shield-check" class="text-cyan"></i> Étape 6 : Ancrage & Certification Hyperledger Fabric
            </h3>
            <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 1.5rem;">
              Registre des transactions scellées dans le bloc pour ce cas :
            </p>
            <div class="nt-table-wrapper">
              <table class="nt-table">
                <thead>
                  <tr>
                    <th>Type d'Artefact</th>
                    <th>Empreinte SHA-256</th>
                    <th>Horodatage UTC</th>
                    <th>Statut Ledger</th>
                  </tr>
                </thead>
                <tbody>
                  ${artifacts.map(a => `
                    <tr>
                      <td><span class="badge badge-blockchain">${a.artifact_type}</span></td>
                      <td><span class="hash-pill"><code>${a.sha256}</code></span></td>
                      <td style="font-size: 0.78rem; color: var(--text-muted);">${a.timestamp || 'N/A'}</td>
                      <td><span class="badge ${a.blockchain_status === 'registered' ? 'badge-accepted' : 'badge-review'}"><span class="badge-dot"></span> ${a.blockchain_status || 'Statut inconnu'}</span></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        `;
      }

      default:
        return `<div class="nt-card" style="padding: 2rem;">Sélectionnez une étape.</div>`;
    }
  }

  bindEvents(currentCase) {
    const tabs = this.container.querySelectorAll(".deck-tab-btn");
    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        this.activeTab = tab.getAttribute("data-tab");
        this.render();
      });
    });

    const switcher = this.container.querySelector("#details-case-switcher");
    if (switcher) {
      switcher.addEventListener("change", (e) => {
        Store.setCurrentCase(e.target.value);
      });
    }

    const rawBtn = this.container.querySelector("#btn-inspect-raw-case");
    if (rawBtn) {
      rawBtn.addEventListener("click", () => {
        Modal.showJson(`Dossier JSON Brut - ${currentCase.case_id}`, currentCase);
      });
    }
  }
}

export const detailsPage = new DetailsPage();
