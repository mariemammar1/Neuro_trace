/**
 * NeuroTrace - Page Historique
 * Searchable, Filterable and Sortable Case Registry Table
 */

import { Store } from "../store.js";
import { CONFIG } from "../config.js";

class HistoryPage {
  constructor() {
    this.container = null;
    this.searchQuery = "";
    this.statusFilter = "ALL"; // 'ALL', 'Accepté', 'Révision requise', 'Rejeté'
    this.tumorFilter = "ALL";
    this.sortKey = "date_desc"; // 'date_desc', 'date_asc', 'conf_desc', 'conf_asc'
    this.page = 1;
    this.pageSize = 8;
  }

  mount(container) {
    this.container = container;
    this.render();

    this.unsubscribe = Store.subscribe((event) => {
      if (event === "cases_updated") {
        this.renderTable();
      }
    });
  }

  unmount() {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  render() {
    this.container.innerHTML = `
      <div class="card-header" style="padding: 0 0 1.5rem 0; border: none;">
        <div class="card-title-group">
          <div class="card-icon"><i data-lucide="archive"></i></div>
          <div>
            <h2>Registre des Analyses IRM</h2>
            <p class="card-subtitle">
              Historique complet des diagnostics, des validations cliniques et des empreintes blockchain.
            </p>
          </div>
        </div>
      </div>

      <!-- Toolbar: Search, Filters & Export -->
      <div class="nt-card" style="padding: 1.25rem 1.5rem; margin-bottom: 1.5rem;">
        <div class="table-toolbar">
          <!-- Search Input -->
          <div class="search-input-wrapper">
            <i data-lucide="search"></i>
            <input type="text" id="history-search-input" class="search-input" placeholder="Rechercher par ID, classe ou statut..." value="${this.searchQuery}" />
          </div>

          <!-- Status Filters -->
          <div class="filter-pills-group" id="status-filter-pills">
            <button type="button" class="filter-pill ${this.statusFilter === 'ALL' ? 'active' : ''}" data-status="ALL">Tous</button>
            <button type="button" class="filter-pill ${this.statusFilter === 'Accepté' ? 'active' : ''}" data-status="Accepté">Acceptés</button>
            <button type="button" class="filter-pill ${this.statusFilter === 'Révision requise' ? 'active' : ''}" data-status="Révision requise">Révision requise</button>
            <button type="button" class="filter-pill ${this.statusFilter === 'Rejeté' ? 'active' : ''}" data-status="Rejeté">Rejetés</button>
          </div>

          <!-- Sorting Dropdown -->
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span style="font-size: 0.8rem; color: var(--text-muted);">Trier par :</span>
            <select id="history-sort-select" class="form-input" style="padding: 0.45rem 0.85rem; font-size: 0.82rem;">
              <option value="date_desc" ${this.sortKey === 'date_desc' ? 'selected' : ''}>Date (Plus récent)</option>
              <option value="date_asc" ${this.sortKey === 'date_asc' ? 'selected' : ''}>Date (Plus ancien)</option>
              <option value="conf_desc" ${this.sortKey === 'conf_desc' ? 'selected' : ''}>Confiance &darr;</option>
              <option value="conf_asc" ${this.sortKey === 'conf_asc' ? 'selected' : ''}>Confiance &uarr;</option>
            </select>

            <button type="button" class="btn btn-secondary btn-sm" id="btn-export-csv" title="Exporter en CSV">
              <i data-lucide="file-spreadsheet"></i> CSV
            </button>
          </div>
        </div>
      </div>

      <!-- Main History Table Card -->
      <div class="nt-card" style="padding: 0; overflow: hidden;">
        <div class="nt-table-wrapper" style="border: none;">
          <table class="nt-table">
            <thead>
              <tr>
                <th>Aperçu</th>
                <th>Identifiant du Cas</th>
                <th>Date & Heure</th>
                <th>Diagnostic IA</th>
                <th>Confiance</th>
                <th>Statut Clinique</th>
                <th>Artefacts</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody id="history-table-tbody">
              <!-- Rendered via JS -->
            </tbody>
          </table>
        </div>

        <!-- Table Footer / Pagination -->
        <div class="card-footer" id="history-pagination-footer">
          <!-- Rendered via JS -->
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons({ root: this.container });
    this.bindEvents();
    this.renderTable();
  }

  getFilteredCases() {
    let cases = [...Store.getCases()];

    // Search query
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase().trim();
      cases = cases.filter(c =>
        c.case_id.toLowerCase().includes(q) ||
        (c.patient_pseudo_id && c.patient_pseudo_id.toLowerCase().includes(q)) ||
        (c.predicted_class && c.predicted_class.toLowerCase().includes(q)) ||
        (c.status && c.status.toLowerCase().includes(q))
      );
    }

    // Status filter
    if (this.statusFilter !== "ALL") {
      cases = cases.filter(c => c.status === this.statusFilter);
    }

    // Sorting
    cases.sort((a, b) => {
      if (this.sortKey === "date_desc") {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      }
      if (this.sortKey === "date_asc") {
        return new Date(a.created_at || 0) - new Date(b.created_at || 0);
      }
      if (this.sortKey === "conf_desc") {
        return (b.confidence || 0) - (a.confidence || 0);
      }
      if (this.sortKey === "conf_asc") {
        return (a.confidence || 0) - (b.confidence || 0);
      }
      return 0;
    });

    return cases;
  }

  renderTable() {
    const tbody = this.container.querySelector("#history-table-tbody");
    const footer = this.container.querySelector("#history-pagination-footer");
    if (!tbody) return;

    const filtered = this.getFilteredCases();
    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / this.pageSize) || 1;

    if (this.page > totalPages) this.page = totalPages;
    const startIndex = (this.page - 1) * this.pageSize;
    const pageItems = filtered.slice(startIndex, startIndex + this.pageSize);

    if (pageItems.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 3rem; color: var(--text-subtle);">
            <i data-lucide="inbox" style="font-size: 2rem; margin-bottom: 0.5rem; opacity: 0.5;"></i>
            <p>Aucun cas ne correspond à vos critères de recherche.</p>
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = pageItems.map(c => {
        const tumorMeta = CONFIG.TUMOR_CLASSES[c.predicted_class] || { label: c.predicted_class, badgeClass: "badge-tumor-glioma" };
        const statusClass = c.status === "Accepté" ? "badge-accepted" : (c.status === "Révision requise" ? "badge-review" : "badge-rejected");
        const thumb = c.images && (c.images.gradcam || c.images.original);
        const formattedDate = new Date(c.created_at || Date.now()).toLocaleDateString("fr-FR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        });
        const artifactCount = Array.isArray(c.artifacts) ? c.artifacts.length : 0;

        return `
          <tr>
            <td>
              <div style="width: 44px; height: 44px; border-radius: 6px; overflow: hidden; background: #000; border: 1px solid var(--border-subtle); display: flex; align-items: center; justify-content: center;">
                ${thumb ? `<img src="${thumb}" alt="Miniature" style="max-width: 100%; max-height: 100%; object-fit: cover;" />` : ""}
              </div>
            </td>
            <td>
              <span class="text-mono" style="font-weight: 700; color: #fff;">${c.case_id}</span>
              ${c.patient_pseudo_id ? `<br><small style="color: var(--text-dim); font-size: 0.72rem;">${c.patient_pseudo_id}</small>` : ''}
            </td>
            <td style="font-size: 0.82rem; color: var(--text-muted);">${formattedDate}</td>
            <td>
              <span class="badge ${tumorMeta.badgeClass}">
                ${tumorMeta.label}
              </span>
            </td>
            <td>
              <strong style="color: #fff;">${(c.confidence || 0).toFixed(1)} %</strong>
            </td>
            <td>
              <span class="badge ${statusClass}">
                <span class="badge-dot"></span> ${c.status}
              </span>
            </td>
            <td>
              <span class="badge badge-blockchain" title="Artefacts scellés sur Fabric">
                <i data-lucide="shield" style="font-size: 0.7rem;"></i> ${artifactCount}
              </span>
            </td>
            <td style="text-align: right; white-space: nowrap;">
              <a href="#result" data-case-id="${c.case_id}" class="btn btn-secondary btn-sm table-case-action" title="Consulter le résultat">
                <i data-lucide="eye"></i>
              </a>
              <a href="#details" data-case-id="${c.case_id}" class="btn btn-secondary btn-sm table-case-action" title="Détails complets du cas">
                <i data-lucide="file-text"></i>
              </a>
              <a href="#blockchain" data-case-id="${c.case_id}" class="btn btn-secondary btn-sm table-case-action" title="Voir sur la Blockchain">
                <i data-lucide="link"></i>
              </a>
              <a href="#integrity" data-case-id="${c.case_id}" class="btn btn-secondary btn-sm table-case-action" title="Vérifier l'intégrité">
                <i data-lucide="check-shield"></i>
              </a>
            </td>
          </tr>
        `;
      }).join("");
    }

    // Pagination footer
    footer.innerHTML = `
      <span style="font-size: 0.8rem; color: var(--text-muted);">
        Affichage de ${pageItems.length > 0 ? startIndex + 1 : 0} à ${startIndex + pageItems.length} sur ${totalItems} cas
      </span>
      <div style="display: flex; gap: 0.4rem; align-items: center;">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-page-prev" ${this.page <= 1 ? 'disabled' : ''}>
          <i data-lucide="chevron-left"></i> Précédent
        </button>
        <span style="font-size: 0.82rem; color: #fff; padding: 0 0.5rem;">Page ${this.page} / ${totalPages}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-page-next" ${this.page >= totalPages ? 'disabled' : ''}>
          Suivant <i data-lucide="chevron-right"></i>
        </button>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons({ root: this.container });

    // Actions click
    tbody.querySelectorAll(".table-case-action").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-case-id");
        if (id) Store.setCurrentCase(id);
      });
    });

    const prevBtn = footer.querySelector("#btn-page-prev");
    const nextBtn = footer.querySelector("#btn-page-next");
    if (prevBtn) prevBtn.addEventListener("click", () => { if (this.page > 1) { this.page--; this.renderTable(); } });
    if (nextBtn) nextBtn.addEventListener("click", () => { if (this.page < totalPages) { this.page++; this.renderTable(); } });
  }

  bindEvents() {
    const searchInput = this.container.querySelector("#history-search-input");
    const sortSelect = this.container.querySelector("#history-sort-select");
    const filterPills = this.container.querySelectorAll("#status-filter-pills .filter-pill");
    const exportCsvBtn = this.container.querySelector("#btn-export-csv");

    searchInput.addEventListener("input", (e) => {
      this.searchQuery = e.target.value;
      this.page = 1;
      this.renderTable();
    });

    sortSelect.addEventListener("change", (e) => {
      this.sortKey = e.target.value;
      this.renderTable();
    });

    filterPills.forEach(pill => {
      pill.addEventListener("click", () => {
        filterPills.forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        this.statusFilter = pill.getAttribute("data-status");
        this.page = 1;
        this.renderTable();
      });
    });

    exportCsvBtn.addEventListener("click", () => this.exportCsv());
  }

  exportCsv() {
    const cases = this.getFilteredCases();
    let csv = "ID_Cas,Patient_Pseudo,Date,Classe_Predite,Confiance_Pct,Statut,Nombre_Artefacts\n";
    cases.forEach(c => {
      csv += `"${c.case_id}","${c.patient_pseudo_id || ''}","${c.created_at || ''}","${c.predicted_class || ''}","${(c.confidence || 0).toFixed(2)}","${c.status || ''}","${(c.artifacts || []).length}"\n`;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `neurotrace_cases_export_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}

export const historyPage = new HistoryPage();
