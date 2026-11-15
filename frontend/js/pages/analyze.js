/**
 * NeuroTrace - Upload and backend-orchestrated MRI analysis
 */

import { API } from "../api.js";
import { Store } from "../store.js";
import { Toast } from "../components/toast.js";

class AnalyzePage {
  constructor() {
    this.container = null;
    this.selectedFile = null;
    this.previewUrl = null;
    this.isProcessing = false;
  }

  mount(container) {
    this.container = container;
    this.render();
    this.bindEvents();
  }

  unmount() {
    if (this.previewUrl) {
      URL.revokeObjectURL(this.previewUrl);
      this.previewUrl = null;
    }
  }

  render() {
    this.container.innerHTML = `
      <div class="card-header" style="padding: 0 0 1.5rem 0; border: none;">
        <div class="card-title-group">
          <div class="card-icon"><i data-lucide="scan-line"></i></div>
          <div>
            <h2>Nouvelle Analyse IRM Cérébrale</h2>
            <p class="card-subtitle">
              Envoyez une image au backend pour lancer le prétraitement, l'inférence, la validation,
              Grad-CAM et l'enregistrement des artefacts par l'orchestrateur.
            </p>
          </div>
        </div>
      </div>

      <div class="analyze-grid">
        <div class="nt-card" style="padding: 1.5rem;">
          <div class="dropzone-container" id="mri-dropzone">
            <input type="file" id="mri-file-input" accept=".jpg,.jpeg,.png,.bmp,.tif,.tiff" style="display: none;" />
            <div class="dropzone-icon"><i data-lucide="upload-cloud"></i></div>
            <div class="dropzone-title">Glissez-déposez une coupe IRM cérébrale</div>
            <p class="dropzone-desc">ou cliquez pour choisir une image sur votre ordinateur.</p>
            <div class="format-badges-list">
              <span class="format-pill">JPG</span>
              <span class="format-pill">PNG</span>
              <span class="format-pill">BMP</span>
              <span class="format-pill">TIFF</span>
              <span class="format-pill">Max 20 Mo</span>
            </div>
          </div>
        </div>

        <div class="nt-card preview-container" style="padding: 1.5rem;">
          <div class="mri-preview-frame" id="preview-frame">
            <div id="preview-placeholder" style="text-align: center; color: var(--text-subtle);">
              <i data-lucide="image" style="font-size: 2.5rem; margin-bottom: 0.5rem; opacity: 0.4;"></i>
              <p style="font-size: 0.85rem;">L'image originale sélectionnée apparaîtra ici</p>
            </div>
            <img id="mri-preview-element" class="mri-preview-img" style="display: none;" alt="Image IRM originale sélectionnée" />
            <div class="preview-overlay-info" id="preview-overlay" style="display: none;">
              <span id="preview-meta-name"></span>
              <span id="preview-meta-size"></span>
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-lg" id="btn-start-pipeline" style="width: 100%; margin-top: 0.5rem;" disabled>
            <i data-lucide="play-circle"></i> Lancer l'analyse complète
          </button>
        </div>
      </div>

      <div class="nt-card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <div class="card-header" style="padding: 0 0 1rem 0;">
          <div class="card-title-group">
            <div class="card-icon"><i data-lucide="git-merge"></i></div>
            <div>
              <h3 class="card-title">Progression du Pipeline NeuroTrace</h3>
              <span class="card-subtitle">Étapes et journal retournés par l'orchestrateur backend</span>
            </div>
          </div>
          <span class="badge badge-blockchain" id="pipeline-status-badge">
            <span class="badge-dot"></span> En attente
          </span>
        </div>

        <div class="pipeline-stepper" id="pipeline-stepper">
          ${[
            ["Prétraitement", "Agent preprocessing"],
            ["Analyse IA", "Agent IA"],
            ["Validation", "Seuils médicaux"],
            ["Grad-CAM", "Agent explainability"],
            ["Calcul SHA-256", "Stockage des artefacts"],
            ["Blockchain", "Agent blockchain"],
            ["Intégrité", "Vérification finale"],
          ].map(([title, detail], index) => `
            <div class="step-card" id="step-card-${index + 1}">
              <div class="step-number">${index + 1}</div>
              <div class="step-title">${title}</div>
              <div class="step-status-tag" id="step-tag-${index + 1}">${detail}</div>
            </div>
          `).join("")}
        </div>

        <div style="margin-top: 1.25rem;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
            <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted);">
              <i data-lucide="terminal" class="text-cyan"></i> Journal d'exécution backend
            </span>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-clear-console">Effacer</button>
          </div>
          <div class="pipeline-console-box" id="pipeline-console">
            <div class="console-line">
              <span class="console-text info">En attente d'une image et de la disponibilité du backend.</span>
            </div>
          </div>
        </div>

        <div id="pipeline-completed-cta" style="display: none; margin-top: 1.5rem; text-align: center; background: rgba(16, 185, 129, 0.08); border: 1px solid var(--color-success-border); border-radius: var(--radius-md); padding: 1.25rem;">
          <h4 style="color: #34d399; margin-bottom: 0.5rem;">Analyse backend terminée.</h4>
          <p id="pipeline-result-summary" style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 1rem;"></p>
          <button type="button" class="btn btn-primary btn-lg" id="btn-view-results-cta">
            <i data-lucide="file-check-2"></i> Consulter les résultats réels
          </button>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons({ root: this.container });
  }

  bindEvents() {
    const dropzone = this.container.querySelector("#mri-dropzone");
    const fileInput = this.container.querySelector("#mri-file-input");

    dropzone.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", (event) => {
      const file = event.target.files[0];
      if (file) this.handleFile(file);
      fileInput.value = "";
    });

    ["dragenter", "dragover"].forEach((eventName) => {
      dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();
        dropzone.classList.add("drag-over");
      });
    });
    ["dragleave", "drop"].forEach((eventName) => {
      dropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();
        dropzone.classList.remove("drag-over");
      });
    });
    dropzone.addEventListener("drop", (event) => {
      const file = event.dataTransfer.files[0];
      if (file) this.handleFile(file);
    });

    this.container.querySelector("#btn-start-pipeline")
      .addEventListener("click", () => this.startPipeline());
    this.container.querySelector("#btn-clear-console")
      .addEventListener("click", () => {
        this.container.querySelector("#pipeline-console").innerHTML = "";
      });
    this.container.querySelector("#btn-view-results-cta")
      .addEventListener("click", () => {
        window.location.hash = "#result";
      });
  }

  handleFile(file) {
    const allowed = [".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"];
    const extension = `.${file.name.split(".").pop().toLowerCase()}`;
    if (!allowed.includes(extension)) {
      Toast.error("Format non supporté. Utilisez JPG, PNG, BMP ou TIFF.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      Toast.error("Le fichier dépasse la limite autorisée de 20 Mo.");
      return;
    }

    this.selectedFile = file;
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = URL.createObjectURL(file);

    const image = this.container.querySelector("#mri-preview-element");
    image.src = this.previewUrl;
    image.style.display = "block";
    this.container.querySelector("#preview-placeholder").style.display = "none";
    this.container.querySelector("#preview-overlay").style.display = "flex";
    this.container.querySelector("#preview-meta-name").textContent = file.name;
    this.container.querySelector("#preview-meta-size").textContent = `${(file.size / 1024).toFixed(1)} Ko`;
    this.container.querySelector("#btn-start-pipeline").disabled = false;
    this.container.querySelector("#pipeline-completed-cta").style.display = "none";

    this.resetSteps();
    this.setStatus("En attente", "badge-blockchain");
    this.clearConsole();
    this.logConsole(`Image sélectionnée : ${file.name} (${(file.size / 1024).toFixed(1)} Ko).`, "info");
  }

  async startPipeline() {
    if (!this.selectedFile || this.isProcessing) return;

    this.isProcessing = true;
    const startButton = this.container.querySelector("#btn-start-pipeline");
    startButton.disabled = true;
    startButton.innerHTML = `<i data-lucide="loader-2" class="spin"></i> Exécution par les agents...`;
    this.setStatus("Exécution backend", "badge-review");
    this.resetSteps();
    this.setStepState(1, "active", "En cours côté backend...");
    this.logConsole("Envoi de l'image à l'orchestrateur NeuroTrace...", "info");
    if (window.lucide) window.lucide.createIcons({ root: this.container });

    try {
      const health = await API.checkHealth();
      if (!health.isOnline) {
        throw new Error("Backend indisponible. Démarrez l'API FastAPI puis réessayez.");
      }

      const response = await API.runWorkflow(this.selectedFile);
      this.displayWorkflow(response.workflow);
      Store.addCase(response.case);
      this.setStatus(
        response.workflow.status === "termine_avec_avertissements"
          ? "Terminé avec avertissements"
          : "Terminé",
        response.workflow.status === "termine_avec_avertissements"
          ? "badge-review"
          : "badge-accepted"
      );
      this.container.querySelector("#pipeline-result-summary").textContent =
        `Cas ${response.case.case_id} — ${response.case.predicted_class || "résultat indisponible"} — ${response.case.status}.`;
      this.container.querySelector("#pipeline-completed-cta").style.display = "block";
      Toast.success(`Analyse du cas ${response.case.case_id} terminée par le backend.`);
    } catch (error) {
      this.setStatus("Échec", "badge-rejected");
      this.logConsole(error.message, "error");
      Toast.error(`L'analyse a échoué : ${error.message}`);
    } finally {
      this.isProcessing = false;
      startButton.disabled = !this.selectedFile;
      startButton.innerHTML = `<i data-lucide="play-circle"></i> Lancer l'analyse complète`;
      if (window.lucide) window.lucide.createIcons({ root: this.container });
    }
  }

  displayWorkflow(workflow) {
    this.clearConsole();
    const stepByAgent = {
      preprocessing_agent: 1,
      ai_agent: 2,
      validation_agent: 3,
      explainability_agent: 4,
    };

    (workflow.execution_log || []).forEach((entry) => {
      const step = stepByAgent[entry.agent];
      if (step) {
        const state = entry.status === "success" ? "completed" : entry.status === "echoue" ? "failed" : null;
        this.setStepState(step, state, entry.status);
      } else if (entry.agent === "blockchain_agent") {
        if (entry.message.includes("enregistré")) {
          this.setStepState(5, "completed", "SHA-256 calculé");
          this.setStepState(6, "completed", "Artefact enregistré");
        } else if (entry.message.includes("Vérification d'intégrité")) {
          this.setStepState(7, entry.status === "success" ? "completed" : "failed", entry.status);
        }
      }

      this.logConsole(`${entry.agent} — ${entry.message}`, entry.status === "success" ? "success" : entry.status === "echoue" ? "error" : "info");
    });

    if (workflow.status === "termine" || workflow.status === "termine_avec_avertissements") {
      this.setStepState(7, "completed", "Workflow terminé");
    }
  }

  resetSteps() {
    const labels = [
      "Agent preprocessing", "Agent IA", "Seuils médicaux", "Agent explainability",
      "Stockage des artefacts", "Agent blockchain", "Vérification finale",
    ];
    labels.forEach((label, index) => this.setStepState(index + 1, null, label));
  }

  setStepState(stepNum, state, tagText) {
    const card = this.container.querySelector(`#step-card-${stepNum}`);
    const tag = this.container.querySelector(`#step-tag-${stepNum}`);
    if (!card) return;
    card.classList.remove("active", "completed", "failed");
    if (state) card.classList.add(state);
    if (tagText && tag) tag.textContent = tagText;
  }

  setStatus(text, badgeClass) {
    const badge = this.container.querySelector("#pipeline-status-badge");
    badge.className = `badge ${badgeClass}`;
    badge.innerHTML = `<span class="badge-dot"></span> ${text}`;
  }

  clearConsole() {
    this.container.querySelector("#pipeline-console").innerHTML = "";
  }

  logConsole(message, type = "normal") {
    const consoleBox = this.container.querySelector("#pipeline-console");
    if (!consoleBox) return;
    const line = document.createElement("div");
    line.className = "console-line";
    line.innerHTML = `<span class="console-text ${type}">${this.escape(message)}</span>`;
    consoleBox.appendChild(line);
    consoleBox.scrollTop = consoleBox.scrollHeight;
  }

  escape(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
}

export const analyzePage = new AnalyzePage();
