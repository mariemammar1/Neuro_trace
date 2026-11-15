/**
 * NeuroTrace - Toast Notifications Component
 */

class ToastManager {
  constructor() {
    this.container = null;
    this.init();
  }

  init() {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      document.body.appendChild(container);
    }
    this.container = container;
  }

  show({ type = "info", title = "", message = "", duration = 4500 }) {
    if (!this.container) this.init();

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    const iconMap = {
      success: "check-circle",
      warning: "alert-triangle",
      error: "alert-octagon",
      info: "info"
    };

    const iconName = iconMap[type] || "info";

    toast.innerHTML = `
      <div class="toast-icon">
        <i data-lucide="${iconName}"></i>
      </div>
      <div class="toast-content">
        ${title ? `<div class="toast-title">${this.escape(title)}</div>` : ""}
        <div class="toast-message">${this.escape(message)}</div>
      </div>
      <button class="toast-close" title="Fermer">
        <i data-lucide="x"></i>
      </button>
    `;

    // Hook close button
    const closeBtn = toast.querySelector(".toast-close");
    closeBtn.addEventListener("click", () => this.dismiss(toast));

    this.container.appendChild(toast);

    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons({ root: toast });
    }

    if (duration > 0) {
      setTimeout(() => this.dismiss(toast), duration);
    }

    return toast;
  }

  dismiss(toast) {
    if (!toast || !toast.parentNode) return;
    toast.style.opacity = "0";
    toast.style.transform = "translateX(50px)";
    toast.style.transition = "all 0.25s ease-out";
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 250);
  }

  success(message, title = "Succès") {
    return this.show({ type: "success", title, message });
  }

  error(message, title = "Erreur") {
    return this.show({ type: "error", title, message, duration: 6500 });
  }

  warning(message, title = "Avertissement") {
    return this.show({ type: "warning", title, message, duration: 5000 });
  }

  info(message, title = "Information") {
    return this.show({ type: "info", title, message });
  }

  escape(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
}

export const Toast = new ToastManager();
