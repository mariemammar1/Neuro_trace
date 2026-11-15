/**
 * NeuroTrace - Frontend configuration and tumor class labels
 */

export const CONFIG = {
  API_BASE_URL: ["3000", "8000"].includes(window.location.port) ? "" : "http://127.0.0.1:8000",

  THRESHOLDS: {
    ACCEPTANCE: 80.0,
    REVIEW: 50.0,
    SCORE_TOLERANCE: 1.5,
  },

  TUMOR_CLASSES: {
    glioma: {
      id: "glioma",
      label: "Gliome",
      color: "#a855f7",
      badgeClass: "badge-tumor-glioma",
      description: "Tumeur prenant naissance dans les cellules gliales du cerveau ou de la moelle épinière.",
      urgency: "Élevée",
    },
    meningioma: {
      id: "meningioma",
      label: "Méningiome",
      color: "#f97316",
      badgeClass: "badge-tumor-meningioma",
      description: "Tumeur prenant naissance dans les méninges, membranes protectrices du cerveau.",
      urgency: "Modérée",
    },
    notumor: {
      id: "notumor",
      label: "Pas de Tumeur",
      color: "#10b981",
      badgeClass: "badge-tumor-notumor",
      description: "Absence de formation tumorale visible dans le parenchyme cérébral.",
      urgency: "Normale",
    },
    pituitary: {
      id: "pituitary",
      label: "Adénome Hypophysaire",
      color: "#06b6d4",
      badgeClass: "badge-tumor-pituitary",
      description: "Tumeur bénigne touchant l'hypophyse, glande régulatrice des sécrétions hormonales.",
      urgency: "Modérée à Élevée",
    },
  },
};
