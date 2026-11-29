/**
 * NeuroTrace - Universal Modal Component
 */

class ModalManager {
  constructor() {
    this.activeModal = null;
    this._escHandler = null;
  }

  open({ title = "", content = "", footer = "", maxWidth = "700px", closable = true }) {
    this.close();

    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.id = "active-modal-backdrop";

    backdrop.innerHTML = `
      <div class="modal-box" style="max-width: ${maxWidth}">
        <div class="modal-header">
          <h3 class="card-title">${title}</h3>
          ${closable ? `
            <button class="btn-ghost btn-sm modal-close-btn" title="Fermer">
              <i data-lucide="x"></i>
            </button>
          ` : ""}
        </div>
        <div class="modal-body">
          ${content}
        </div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ""}
      </div>
    `;

    document.body.appendChild(backdrop);
    this.activeModal = backdrop;

    // Trigger animation
    requestAnimationFrame(() => {
      backdrop.classList.add("open");
    });

    // Close handlers
    if (closable) {
      const closeBtn = backdrop.querySelector(".modal-close-btn");
      if (closeBtn) closeBtn.addEventListener("click", () => this.close());

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) this.close();
      });

      this._escHandler = (e) => {
        if (e.key === "Escape") {
          this.close();
        }
      };
      document.addEventListener("keydown", this._escHandler);
    }

    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons({ root: backdrop });
    }

    return backdrop;
  }

  close() {
    if (this._escHandler) {
      document.removeEventListener("keydown", this._escHandler);
      this._escHandler = null;
    }
    if (!this.activeModal) return;
    const modal = this.activeModal;
    modal.classList.remove("open");
    setTimeout(() => {
      if (modal.parentNode) modal.parentNode.removeChild(modal);
    }, 250);
    this.activeModal = null;
  }

  showJson(title, data) {
    const jsonString = JSON.stringify(data, null, 2);
    const content = `
      <pre style="background: #02050e; border: 1px solid rgba(6,182,212,0.25); border-radius: 8px; padding: 1.25rem; font-family: var(--font-family-mono); font-size: 0.84rem; color: #38bdf8; max-height: 480px; overflow: auto; line-height: 1.5;">${this.escape(jsonString)}</pre>
    `;
    const footer = `
      <button class="btn btn-secondary btn-sm" id="modal-copy-json-btn">
        <i data-lucide="copy"></i> Copier JSON
      </button>
      <button class="btn btn-primary btn-sm modal-close-btn">Fermer</button>
    `;
    const modal = this.open({ title, content, footer, maxWidth: "780px" });
    const copyBtn = modal.querySelector("#modal-copy-json-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(jsonString);
        copyBtn.innerHTML = '<i data-lucide="check"></i> Copié !';
        if (window.lucide) window.lucide.createIcons({ root: copyBtn });
        setTimeout(() => {
          copyBtn.innerHTML = '<i data-lucide="copy"></i> Copier JSON';
          if (window.lucide) window.lucide.createIcons({ root: copyBtn });
        }, 2000);
      });
    }
  }

  escape(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
}

export const Modal = new ModalManager();
