/**
 * NeuroTrace - Application State Store
 * Manages cases, active selection, KPIs and system connectivity states
 */

class AppStore {
  constructor() {
    this.cases = [];
    this.currentCaseId = null;
    this.systemStatus = {
      api: false,
      apiMessage: "Détection en cours...",
      postgres: "unknown",
      fabric: "unknown",
      lastCheck: null
    };
    try {
      this.currentUser = JSON.parse(localStorage.getItem("neurotrace_user") || "null");
    } catch {
      this.currentUser = null;
    }
    this.listeners = [];

    this.init();
  }

  setUser(user) {
    this.currentUser = user || null;
    if (this.currentUser) {
      localStorage.setItem("neurotrace_user", JSON.stringify(this.currentUser));
    } else {
      localStorage.removeItem("neurotrace_user");
    }
    this.notify("auth_changed", this.currentUser);
  }

  getUser() {
    return this.currentUser;
  }

  isAuthenticated() {
    return !!this.currentUser;
  }

  init() {
    this.cases = [];
    this.currentCaseId = null;
  }

  setCases(cases) {
    this.cases = Array.isArray(cases) ? cases : [];
    if (!this.cases.some((item) => item.case_id === this.currentCaseId)) {
      this.currentCaseId = this.cases[0]?.case_id || null;
    }
    this.notify("cases_updated", this.cases);
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  notify(event, data) {
    this.listeners.forEach((listener) => {
      try {
        listener(event, data);
      } catch (err) {
        console.error("Store listener error:", err);
      }
    });
  }

  getCases() {
    return this.cases;
  }

  getCase(caseId) {
    return this.cases.find((c) => c.case_id === caseId) || null;
  }

  getCurrentCase() {
    return this.getCase(this.currentCaseId);
  }

  setCurrentCase(caseId) {
    this.currentCaseId = caseId;
    this.notify("case_selected", this.getCurrentCase());
  }

  addCase(newCase) {
    const index = this.cases.findIndex((c) => c.case_id === newCase.case_id);
    if (index >= 0) {
      this.cases[index] = { ...this.cases[index], ...newCase };
    } else {
      this.cases.unshift(newCase);
    }

    this.currentCaseId = newCase.case_id;

    this.notify("cases_updated", this.cases);
    this.notify("case_selected", newCase);
  }

  updateSystemStatus(statusUpdate) {
    this.systemStatus = {
      ...this.systemStatus,
      ...statusUpdate,
      lastCheck: new Date()
    };
    this.notify("system_status_updated", this.systemStatus);
  }

  getMetrics() {
    const totalCases = this.cases.length;
    let accepted = 0;
    let review = 0;
    let rejected = 0;
    let totalArtifacts = 0;

    const classCounts = {
      glioma: 0,
      meningioma: 0,
      notumor: 0,
      pituitary: 0
    };

    this.cases.forEach((c) => {
      if (c.status === "Accepté") accepted++;
      else if (c.status === "Révision requise") review++;
      else if (c.status === "Rejeté") rejected++;

      if (c.predicted_class && classCounts[c.predicted_class] !== undefined) {
        classCounts[c.predicted_class]++;
      }

      if (Array.isArray(c.artifacts)) {
        totalArtifacts += c.artifacts.length;
      }
    });

    return {
      totalCases,
      accepted,
      review,
      rejected,
      totalArtifacts,
      classCounts
    };
  }
}

export const Store = new AppStore();
