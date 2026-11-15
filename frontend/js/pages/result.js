/**
 * NeuroTrace - Page Résultat
 * 4-Image Comparison Deck, ResNet50 Diagnostic, Confidence Gauge,
 * Clinical Validation Checklist & Grad-CAM Interpretability
 */

import { Store } from "../store.js";
import { CONFIG } from "../config.js";
import { Toast } from "../components/toast.js";
import { Modal } from "../components/modal.js";

class ResultPage {
  constructor() {
    this.container = null;
    this.activeImageKey = "gradcam"; // 'original', 'processed', 'heatmap', 'gradcam'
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
          <i data-lucide="folder-search" style="font-size: 3rem; color: var(--text-dim); margin-bottom: 1rem;"></i>
          <h3>Aucun cas sélectionné</h3>
          <p style="margin-top: 0.5rem;">Sélectionnez un cas dans l'historique ou lancez une nouvelle analyse.</p>
          <a href="#analyze" class="btn btn-primary" style="margin-top: 1.5rem;">
            <i data-lucide="plus-circle"></i> Lancer une analyse
          </a>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons({ root: this.container });
      return;
    }

    const tumorMeta = CONFIG.TUMOR_CLASSES[currentCase.predicted_class] || {
      label: currentCase.predicted_class,
      color: "#2563eb",
      badgeClass: "badge-tumor-glioma",
      description: "Pathologie cérébrale détectée par le modèle."
    };

    const isAccepted = currentCase.status === "Accepté";
    const isReview = currentCase.status === "Révision requise";
    const validationBoxClass = isAccepted ? "accepted" : (isReview ? "review" : "rejected");
    const statusBadgeClass = isAccepted ? "badge-accepted" : (isReview ? "badge-review" : "badge-rejected");

    const images = currentCase.images || {};
    const availableImages = ["original", "processed", "heatmap", "gradcam"]
      .filter((key) => images[key]);
    if (!images[this.activeImageKey]) {
      this.activeImageKey = availableImages[0] || "original";
    }
    const currentImgSrc = images[this.activeImageKey];

    const formattedDate = new Date(currentCase.created_at || Date.now()).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short"
    });

    const confidenceValue = currentCase.confidence ? currentCase.confidence.toFixed(1) : "0.0";

    this.container.innerHTML = `
      <!-- Result Page Header & Case Selector -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.75rem; flex-wrap: wrap; gap: 1rem;">
        <div>
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <h2>Rapport d'Analyse IRM : <span class="text-mono text-cyan">${currentCase.case_id}</span></h2>
            <span class="badge ${statusBadgeClass}">
              <span class="badge-dot"></span> ${currentCase.status}
            </span>
          </div>
          <p class="card-subtitle" style="margin-top: 0.25rem;">
            Patient Pseudonymisé : <strong style="color: #fff;">${currentCase.patient_pseudo_id || 'NT-ANON'}</strong> &bull; Analysé le ${formattedDate}
          </p>
        </div>

        <div style="display: flex; gap: 0.75rem; align-items: center;">
          <!-- Case Switcher Dropdown -->
          <select id="result-case-selector" class="form-input" style="padding: 0.5rem 0.85rem; font-size: 0.82rem;">
            ${Store.getCases().map(c => `
              <option value="${c.case_id}" ${c.case_id === currentCase.case_id ? "selected" : ""}>
                ${c.case_id} (${c.predicted_class} - ${c.status})
              </option>
            `).join("")}
          </select>

          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-report">
            <i data-lucide="download"></i> Exporter
          </button>
          <a href="#blockchain" class="btn btn-primary btn-sm">
            <i data-lucide="link"></i> Voir Blockchain
          </a>
        </div>
      </div>

      <!-- Main Layout Grid -->
      <div class="result-layout-grid">
        <!-- Left Column: 4-Images Comparison Viewer -->
        <div class="nt-card" style="padding: 1.5rem;">
          <div class="card-header" style="padding: 0 0 1rem 0;">
            <div class="card-title-group">
              <div class="card-icon"><i data-lucide="layers"></i></div>
              <div>
                <h3 class="card-title">Exploration Multimodale de l'IRM</h3>
                <span class="card-subtitle">Comparaison de l'image brute, prétraitée et des cartes Grad-CAM</span>
              </div>
            </div>
          </div>

          <!-- Mode Selection Tabs -->
          <div class="image-deck-tabs" style="margin-bottom: 1rem;">
            <button type="button" class="deck-tab-btn ${this.activeImageKey === 'original' ? 'active' : ''}" data-view="original">
              <i data-lucide="image"></i> 1. IRM Originale
            </button>
            <button type="button" class="deck-tab-btn ${this.activeImageKey === 'processed' ? 'active' : ''}" data-view="processed">
              <i data-lucide="crop"></i> 2. Prétraitée (224x224)
            </button>
            <button type="button" class="deck-tab-btn ${this.activeImageKey === 'heatmap' ? 'active' : ''}" data-view="heatmap">
              <i data-lucide="flame"></i> 3. Heatmap
            </button>
            <button type="button" class="deck-tab-btn ${this.activeImageKey === 'gradcam' ? 'active' : ''}" data-view="gradcam">
              <i data-lucide="crosshair"></i> 4. Overlay Grad-CAM
            </button>
          </div>

          <!-- Main Interactive Image Display -->
          <div class="main-image-display-frame">
            ${currentImgSrc
              ? `<img id="result-main-image" src="${currentImgSrc}" alt="Vue IRM" />`
              : `<p style="padding: 2rem; color: var(--text-muted);">Aucune image disponible pour ce cas.</p>`}
            <div class="preview-overlay-info">
              <span id="current-view-legend">
                ${this.getViewLegend(this.activeImageKey)}
              </span>
              <span class="text-cyan">Artefact issu du backend</span>
            </div>
          </div>

          <!-- Thumbnails Row -->
          <div class="deck-thumbnails-row" style="margin-top: 1rem;">
            ${[
              ["original", "Originale"],
              ["processed", "224x224 RGB"],
              ["heatmap", "Heatmap"],
              ["gradcam", "Grad-CAM"],
            ].filter(([key]) => images[key]).map(([key, label]) => `
              <div class="deck-thumb ${this.activeImageKey === key ? "active" : ""}" data-view="${key}">
                <img src="${images[key]}" alt="${label}" />
                <div class="deck-thumb-label">${label}</div>
              </div>
            `).join("")}
          </div>

          <!-- Grad-CAM Interpretation Box -->
          <div style="background: rgba(15, 23, 42, 0.6); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 1.25rem; margin-top: 1.25rem;">
            <h4 style="font-size: 0.9rem; display: flex; align-items: center; gap: 0.4rem; color: #fff; margin-bottom: 0.4rem;">
              <i data-lucide="sparkles" class="text-cyan"></i> Interprétabilité Grad-CAM (Gradient-weighted Class Activation Mapping)
            </h4>
            <p style="font-size: 0.8rem; color: var(--text-muted); line-height: 1.5;">
              La carte thermique met en évidence les zones d'activation maximale de la dernière couche convolutive (<code>conv5_block3_out</code>) de ResNet50. Les régions chaudes (rouge/jaune) correspondent aux zones discriminantes ayant orienté la classification vers <strong>${tumorMeta.label}</strong>.
            </p>
          </div>
        </div>

        <!-- Right Column: Diagnostic, Probabilities, Validation Checklist & Model Specs -->
        <div style="display: flex; flex-direction: column; gap: 1.5rem;">
          <!-- Classification Banner & Gauge -->
          <div class="nt-card diagnostic-hero-card">
            <div>
              <span class="card-subtitle">Diagnostic Principal Prédit par l'IA :</span>
              <div class="predicted-class-banner" style="margin-top: 0.5rem; border-color: ${tumorMeta.color}66; box-shadow: 0 0 25px ${tumorMeta.color}22;">
                <div>
                  <div class="predicted-class-name" style="color: ${tumorMeta.color};">
                    ${tumorMeta.label}
                  </div>
                  <span style="font-size: 0.78rem; color: var(--text-muted); font-family: var(--font-family-mono);">
                    Classe : ${currentCase.predicted_class}
                  </span>
                </div>
                <span class="badge ${tumorMeta.badgeClass}" style="font-size: 0.85rem; padding: 0.4rem 0.9rem;">
                  ${tumorMeta.label}
                </span>
              </div>
            </div>

            <!-- Confidence Radial Gauge -->
            <div class="confidence-gauge-box">
              <div class="gauge-circle" style="--gauge-percent: ${confidenceValue}; background: conic-gradient(${tumorMeta.color} calc(${confidenceValue} * 1%), rgba(255, 255, 255, 0.05) 0); box-shadow: 0 0 25px ${tumorMeta.color}33;">
                <div class="gauge-circle-inner">
                  <span class="gauge-value-number">${confidenceValue}</span>
                  <span class="gauge-unit">%</span>
                </div>
              </div>
              <div style="flex: 1;">
                <div style="font-size: 0.95rem; font-weight: 600; color: #fff;">Indice de Confiance IA</div>
                <p style="font-size: 0.78rem; color: var(--text-muted); margin-top: 0.25rem;">
                  Probabilité a posteriori softmax calculée sur l'espace d'inférence ResNet50.
                </p>
                <div style="margin-top: 0.4rem; font-size: 0.75rem;">
                  Seuil d'acceptation : <strong class="text-emerald">&ge; 80.0%</strong>
                </div>
              </div>
            </div>

            <!-- 4-Classes Breakdown -->
            <div>
              <span style="font-size: 0.82rem; font-weight: 600; color: var(--text-muted); display: block; margin-bottom: 0.75rem;">
                Distribution des Probabilités Multiclasses :
              </span>
              <div class="scores-breakdown-list">
                ${this.renderScoresBreakdown(currentCase.class_scores, currentCase.predicted_class)}
              </div>
            </div>
          </div>

          <!-- Clinical Validation Decision Box -->
          <div class="nt-card" style="padding: 1.5rem;">
            <div class="card-header" style="padding: 0 0 1rem 0;">
              <div class="card-title-group">
                <div class="card-icon"><i data-lucide="clipboard-check"></i></div>
                <div>
                  <h3 class="card-title">Décision de Validation Clinique</h3>
                  <span class="card-subtitle">Évaluation automatisée basée sur les règles médicales</span>
                </div>
              </div>
            </div>

            <div class="validation-decision-box ${validationBoxClass}" style="margin-top: 0.5rem;">
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <strong style="font-size: 1.05rem;">Statut : ${currentCase.status}</strong>
                <span class="badge ${statusBadgeClass}">
                  <span class="badge-dot"></span> ${currentCase.is_valid ? 'Conforme' : 'Alerte'}
                </span>
              </div>
              <ul class="validation-reasons-list">
                ${(currentCase.validation_reasons || ["Vérification des seuils"]).map(r => `
                  <li>
                    <i data-lucide="${isAccepted ? 'check' : 'alert-circle'}" class="${isAccepted ? 'text-emerald' : 'text-amber'}" style="margin-top: 2px;"></i>
                    <span>${r}</span>
                  </li>
                `).join("")}
              </ul>
            </div>
          </div>

          <!-- AI Model Technical Card -->
          <div class="nt-card" style="padding: 1.25rem 1.5rem;">
            <div class="card-header" style="padding: 0 0 0.85rem 0;">
              <div class="card-title-group">
                <div class="card-icon" style="background: rgba(37,99,235,0.12); color: #60a5fa;"><i data-lucide="cpu"></i></div>
                <div>
                  <h4 class="card-title" style="font-size: 0.95rem;">Modèle ResNet50 & Paramètres</h4>
                  <span class="card-subtitle">Architecture de Deep Learning déployée</span>
                </div>
              </div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 0.5rem; font-size: 0.8rem; margin-top: 0.5rem;">
              <div class="flex justify-between">
                <span class="text-muted">Identifiant :</span>
                <span class="text-mono text-cyan">${currentCase.model_id || 'Indisponible'}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Architecture :</span>
                <span>ResNet-50 (50 couches résiduelles)</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Résolution d'entrée :</span>
                <span class="text-mono">224 &times; 224 pixels, 3 canaux RGB</span>
              </div>
              <div class="flex justify-between">
                <span class="text-muted">Classes de sortie :</span>
                <span>Glioma, Meningioma, No Tumor, Pituitary</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons({ root: this.container });
    this.bindEvents(currentCase);
  }

  renderScoresBreakdown(scores, predictedClass) {
    if (!scores) return `<div class="text-muted">Scores indisponibles</div>`;

    const classes = [
      { key: "glioma", label: "Gliome", fillClass: "fill-glioma" },
      { key: "meningioma", label: "Méningiome", fillClass: "fill-meningioma" },
      { key: "notumor", label: "Pas de Tumeur", fillClass: "fill-notumor" },
      { key: "pituitary", label: "Adénome Hypophysaire", fillClass: "fill-pituitary" }
    ];

    return classes.map(c => {
      const score = (scores[c.key] !== undefined ? scores[c.key] : 0).toFixed(2);
      const isPredicted = c.key === predictedClass;

      return `
        <div class="score-row">
          <div class="score-row-header">
            <span style="color: ${isPredicted ? '#fff' : 'var(--text-muted)'}; font-weight: ${isPredicted ? '700' : '400'};">
              ${c.label} ${isPredicted ? '<span class="text-cyan">(Sélectionné)</span>' : ''}
            </span>
            <span class="text-mono" style="color: ${isPredicted ? 'var(--color-accent-cyan)' : 'var(--text-muted)'}; font-weight: 600;">
              ${score} %
            </span>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar-fill ${c.fillClass}" style="width: ${score}%;"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  getViewLegend(key) {
    switch (key) {
      case "original": return "Image IRM brute non traitée";
      case "processed": return "Image prétraitée (Recadrage, RGB, 224x224 normalisée)";
      case "heatmap": return "Carte thermique d'activation Grad-CAM (Jet Colormap)";
      case "gradcam": return "Superposition Grad-CAM (Visualisation clinique explicative)";
      default: return "Visualisation IRM";
    }
  }

  bindEvents(currentCase) {
    // Switch images
    const tabs = this.container.querySelectorAll(".deck-tab-btn, .deck-thumb");
    const mainImg = this.container.querySelector("#result-main-image");
    const legend = this.container.querySelector("#current-view-legend");

    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        const view = tab.getAttribute("data-view");
        const images = currentCase.images || {};
        if (!images[view]) return;
        this.activeImageKey = view;

        if (mainImg) mainImg.src = images[view];
        if (legend) legend.textContent = this.getViewLegend(view);

        // Update active class
        this.container.querySelectorAll(".deck-tab-btn").forEach(t => t.classList.toggle("active", t.getAttribute("data-view") === view));
        this.container.querySelectorAll(".deck-thumb").forEach(t => t.classList.toggle("active", t.getAttribute("data-view") === view));
      });
    });

    // Case Switcher dropdown
    const caseSelector = this.container.querySelector("#result-case-selector");
    if (caseSelector) {
      caseSelector.addEventListener("change", (e) => {
        Store.setCurrentCase(e.target.value);
      });
    }

    // Export report
    const exportBtn = this.container.querySelector("#btn-export-report");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        window.print();
      });
    }
  }
}

export const resultPage = new ResultPage();
