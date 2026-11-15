/**
 * NeuroTrace - Page Vérification d'Intégrité
 * Interactive Cryptographic Proof Lab & Visual Hash Duel
 * Two Radical Visual States: Intégrité Vérifiée (Emerald) vs Modification Détectée (Crimson Alert)
 */

import { Store } from "../store.js";
import { API } from "../api.js";
import { Toast } from "../components/toast.js";

class IntegrityPage {
  constructor() {
    this.container = null;
    this.selectedCaseId = null;
    this.selectedArtifactId = null;
    this.isVerifying = false;
  }

  mount(container) {
    this.container = container;
    const currentCase = Store.getCurrentCase();
    this.selectedCaseId = currentCase ? currentCase.case_id : null;
    this.render();

    this.unsubscribe = Store.subscribe((event) => {
      if (event === "case_selected") {
        const c = Store.getCurrentCase();
        this.selectedCaseId = c ? c.case_id : null;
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
    const cases = Store.getCases();
    const currentCase = Store.getCase(this.selectedCaseId) || cases[0];
    const artifacts = currentCase?.artifacts || [];

    if (!currentCase) {
      this.container.innerHTML = `
        <div class="nt-card" style="padding: 3rem; text-align: center;">
          <p>Aucun cas enregistré. Lancez une analyse pour vérifier ses artefacts.</p>
        </div>
      `;
      return;
    }

    this.selectedCaseId = currentCase.case_id;
    if (!artifacts.some((artifact) => artifact.artifact_id === this.selectedArtifactId)) {
      this.selectedArtifactId = artifacts[0]?.artifact_id || null;
    }

    this.container.innerHTML = `
      <div class="card-header" style="padding: 0 0 1.5rem 0; border: none;">
        <div class="card-title-group">
          <div class="card-icon" style="background: rgba(16,185,129,0.15); color: #34d399;"><i data-lucide="shield-alert"></i></div>
          <div>
            <h2>Laboratoire de Preuve Cryptographique & Vérification d'Intégrité</h2>
            <p class="card-subtitle">
              Comparaison au bit près entre l'empreinte physique actuelle du fichier (SHA-256) et l'empreinte immuable ancrée sur Hyperledger Fabric.
            </p>
          </div>
        </div>
      </div>

      <!-- Control Panel: Select Case, Artifact & Launch Verification -->
      <div class="nt-card" style="padding: 1.75rem; margin-bottom: 2rem;">
        <div style="display: grid; grid-template-columns: 1fr 1fr auto; gap: 1rem; align-items: flex-end;">
          <!-- Case Select -->
          <div class="form-group">
            <label class="form-label"><i data-lucide="folder"></i> 1. Sélectionner un Cas :</label>
            <select id="integrity-case-select" class="form-input">
              ${cases.map(c => `
                <option value="${c.case_id}" ${c.case_id === this.selectedCaseId ? "selected" : ""}>
                  ${c.case_id} (${c.predicted_class} - ${c.status})
                </option>
              `).join("")}
            </select>
          </div>

          <!-- Artifact Select -->
          <div class="form-group">
            <label class="form-label"><i data-lucide="file-check"></i> 2. Sélectionner un Artefact :</label>
            <select id="integrity-artifact-select" class="form-input">
              ${artifacts.map(a => `
                <option value="${a.artifact_id}" ${a.artifact_id === this.selectedArtifactId ? "selected" : ""}>
                  ${a.artifact_type} (${(a.artifact_id || '').substring(0, 8)}...)
                </option>
              `).join("")}
            </select>
          </div>

          <!-- Verification Launch Button -->
          <div>
            <button type="button" class="btn btn-primary" id="btn-run-verify" style="padding: 0.75rem 1.5rem;">
              <i data-lucide="scan-line"></i> Lancer la Vérification
            </button>
          </div>
        </div>
      </div>

      <!-- Hash Duel Comparison Grid -->
      <div class="integrity-duel-frame">
        <!-- Card 1: Registered Hash on Blockchain Ledger -->
        <div class="hash-duel-card" id="card-ledger-hash">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 0.88rem; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 0.45rem;">
              <i data-lucide="layers" class="text-cyan"></i> Empreinte Enregistrée (Ledger Hyperledger Fabric)
            </span>
            <span class="badge badge-blockchain">Certifiée Immuable</span>
          </div>
          <p style="font-size: 0.76rem; color: var(--text-subtle);">
            Hash SHA-256 scellé dans le bloc lors de l'enregistrement de l'artefact.
          </p>
          <div class="hash-duel-box text-cyan" id="box-ledger-hash">
            Sélectionnez un artefact et lancez la vérification...
          </div>
        </div>

        <!-- Card 2: Recalculated Hash on Physical Storage -->
        <div class="hash-duel-card" id="card-recalculated-hash">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 0.88rem; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 0.45rem;">
              <i data-lucide="cpu" class="text-blue"></i> Empreinte Recalculée (Fichier Physique Actuel)
            </span>
            <span class="badge badge-secondary" id="recalc-status-badge">Prêt pour recalcul</span>
          </div>
          <p style="font-size: 0.76rem; color: var(--text-subtle);">
            Hash SHA-256 recalculé dynamiquement à partir des octets du fichier sur le disque.
          </p>
          <div class="hash-duel-box" id="box-recalculated-hash" style="color: var(--text-muted);">
            En attente du calcul cryptographique...
          </div>
        </div>
      </div>

      <!-- VISUAL STATE 1: INTÉGRITÉ VÉRIFIÉE (EMERALD) -->
      <div class="verification-result-display" id="result-state-verified">
        <div class="result-shield-icon">
          <i data-lucide="shield-check"></i>
        </div>
        <div>
          <h3 class="result-title" id="integrity-result-title">Résultat de vérification</h3>
          <p style="font-size: 0.95rem; color: #e2e8f0; max-width: 680px; margin-top: 0.5rem; line-height: 1.5;">
          <span id="integrity-result-message">Aucune vérification exécutée.</span>
          </p>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons({ root: this.container });
    this.bindEvents(currentCase);
  }

  bindEvents(currentCase) {
    const caseSelect = this.container.querySelector("#integrity-case-select");
    const artSelect = this.container.querySelector("#integrity-artifact-select");
    const verifyBtn = this.container.querySelector("#btn-run-verify");
    verifyBtn.disabled = !currentCase?.artifacts?.length;

    caseSelect.addEventListener("change", (e) => {
      this.selectedCaseId = e.target.value;
      const c = Store.getCase(this.selectedCaseId);
      this.selectedArtifactId = c?.artifacts?.[0]?.artifact_id || null;
      this.render();
    });

    artSelect.addEventListener("change", (e) => {
      this.selectedArtifactId = e.target.value;
      this.hideResults();
    });

    verifyBtn.addEventListener("click", () => this.executeVerification());
  }

  hideResults() {
    const v = this.container.querySelector("#result-state-verified");
    if (v) v.className = "verification-result-display";

    const boxRecalc = this.container.querySelector("#box-recalculated-hash");
    if (boxRecalc) {
      boxRecalc.textContent = "En attente du calcul cryptographique...";
      boxRecalc.style.color = "var(--text-muted)";
    }
  }

  async executeVerification() {
    if (this.isVerifying) return;

    const currentCase = Store.getCase(this.selectedCaseId);
    const art = currentCase?.artifacts?.find(a => a.artifact_id === this.selectedArtifactId);
    if (!currentCase || !art) {
      Toast.error("Sélectionnez un cas et un artefact à vérifier.");
      return;
    }
    this.isVerifying = true;

    const boxLedger = this.container.querySelector("#box-ledger-hash");
    const boxRecalc = this.container.querySelector("#box-recalculated-hash");
    const verifyBtn = this.container.querySelector("#btn-run-verify");
    const resVerified = this.container.querySelector("#result-state-verified");

    verifyBtn.disabled = true;
    verifyBtn.innerHTML = `<i data-lucide="loader-2" class="spin"></i> Calcul du Hash...`;
    if (window.lucide) window.lucide.createIcons({ root: verifyBtn });
    boxRecalc.innerHTML = `<span class="spin" style="display: inline-block;">&bull;</span> Recalcul du hash SHA-256 des octets du fichier...`;

    try {
      const result = await API.verifyArtifact(currentCase.case_id, art.artifact_id);
      boxLedger.textContent = result.original_hash || "Empreinte ledger indisponible";
      boxRecalc.textContent = result.current_hash || "Empreinte recalculée indisponible";
      const isValid = result.integrity_valid === true;
      boxRecalc.style.color = isValid ? "#34d399" : "#f87171";
      resVerified.className = `verification-result-display state-${isValid ? "verified" : "tampered"}`;
      this.container.querySelector("#integrity-result-title").textContent =
        isValid ? "Intégrité vérifiée" : "Écart d'intégrité détecté";
      this.container.querySelector("#integrity-result-message").textContent =
        result.message || result.status || "Le backend n'a pas fourni de détail.";
      this.container.querySelector("#recalc-status-badge").textContent =
        result.status || "Vérification terminée";
      if (isValid) {
        Toast.success(result.message || "Intégrité vérifiée par le backend.");
      } else {
        Toast.error(result.message || "Le backend a détecté un problème d'intégrité.");
      }
    } catch (error) {
      boxRecalc.textContent = error.message;
      boxRecalc.style.color = "#f87171";
      Toast.error(`La vérification backend a échoué : ${error.message}`);
    } finally {
      verifyBtn.disabled = false;
      verifyBtn.innerHTML = `<i data-lucide="scan-line"></i> Lancer la Vérification`;
      this.isVerifying = false;
      if (window.lucide) window.lucide.createIcons({ root: this.container });
    }
  }
}

export const integrityPage = new IntegrityPage();
