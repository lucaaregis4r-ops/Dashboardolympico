const METRICS = [
  { key: "loadScore", label: "Desgaste percebido", max: 5, color: "#4246a6" },
  { key: "recoveryScore", label: "Recuperação", max: 5, color: "#168a64" },
  { key: "hooperIndex", label: "Índice Hooper (4–20)", max: 20, color: "#3b82f6" },
  { key: "acwr", label: "ACWR (EWMA)", max: 3, color: "#f59e0b" },
  { key: "zScore", label: "Z-Score Desgaste", max: 4, min: -3, color: "#ec4899" },
  { key: "painLevel", label: "Dor (0–10)", max: 10, color: "#df3046" },
  { key: "fatigueScore", label: "Fadiga", max: 5, color: "#d98418" },
  { key: "sleepScore", label: "Insônia/Sono", max: 5, color: "#4777c9" },
  { key: "muscleScore", label: "Dor muscular", max: 5, color: "#7856b8" },
  { key: "stressScore", label: "Estresse", max: 5, color: "#b9427f" },
  { key: "moodScore", label: "Humor", max: 5, color: "#168d82" },
];

const MODALITY_DEFS = [
  { id: "basquete", label: "Basquete", matchers: ["BASQUETE"] },
  { id: "volei-feminino", label: "Vôlei feminino", matchers: ["VOLEI FEM"] },
  { id: "volei-masculino", label: "Vôlei masculino", matchers: ["VOLEI MASC"] },
  { id: "natacao", label: "Natação", matchers: ["NATACAO"] },
  { id: "futsal", label: "Futsal", matchers: ["FUTSAL"] },
];

const STORAGE_KEY = "dashboard-olympico-training-checks";
const LOGIN_SESSION_KEY = "dashboard-olympico-authenticated";
const LOGIN_USER = "olympico";
const LOGIN_PASSWORD = "olympico80";
const DEPLOYMENT = {
  staticHosting: false,
  reportsEnabled: true,
  athletesUrl: "/api/athletes",
  attendanceUrl: "/api/attendance",
  physiotherapyUrl: "/api/physiotherapy",
  ...(window.OLYMPICO_CONFIG || {}),
};
const state = {
  athletes: [],
  categories: [],
  updatedAt: null,
  selectedAthleteId: null,
  selectedTeam: "",
  viewMode: "athlete",
  activeSection: "panel",
  filters: {
    search: "",
    category: "",
  },
  controls: {
    timeline: {
      period: String(OlympicoAnalysis.ANALYSIS_CONFIG.trendDays),
      metrics: ["loadScore", "recoveryScore", "painLevel", "stressScore"],
    },
    profile: {
      period: String(OlympicoAnalysis.ANALYSIS_CONFIG.trendDays),
      metrics: ["loadScore", "recoveryScore", "fatigueScore", "sleepScore", "stressScore"],
    },
    distribution: {
      period: "latest",
      metrics: ["loadScore", "recoveryScore", "painLevel", "stressScore"],
    },
    sample: {
      period: "latest",
      metric: "loadScore",
    },
  },
  charts: {
    timeline: null,
    profile: null,
    distribution: null,
    sample: null,
  },
  trainingCalendar: null,
  trainingChecks: loadTrainingChecks(),
  staffDrawerOpen: false,
  staffReturnFocus: null,
  staffModality: "all",
  exportInFlight: false,
  selectedTrainingDate: null,
  physiotherapy: {
    items: [],
    modalities: [],
    updatedAtLabel: "",
    loaded: false,
    loading: false,
    error: "",
    filters: {
      search: "",
      modality: "",
      team: "",
      severity: "",
    },
  },
  attendance: {
    items: [],
    modalities: [],
    teams: [],
    summary: {},
    sourceStatus: "unavailable",
    failedTeams: 0,
    updatedAt: "",
    loaded: false,
    loading: false,
    error: "",
    filters: { search: "", modality: "", team: "", match: "" },
  },
  risk: {
    items: [],
    filters: {
      search: "",
      modality: "",
      category: "",
      level: "high",
    },
  },
};

const elements = {
  appShell: document.querySelector("#app-shell"),
  loginScreen: document.querySelector("#login-screen"),
  loginForm: document.querySelector("#login-form"),
  loginUser: document.querySelector("#login-user"),
  loginPassword: document.querySelector("#login-password"),
  loginError: document.querySelector("#login-error"),
  logoutButton: document.querySelector("#logout-button"),
  stats: document.querySelector("#stats"),
  updatedAt: document.querySelector("#updated-at"),
  searchInput: document.querySelector("#search-input"),
  categoryFilter: document.querySelector("#category-filter"),
  refreshButton: document.querySelector("#refresh-button"),
  exportMenu: document.querySelector("#export-menu"),
  exportButtons: document.querySelector("#export-buttons"),
  resultsCount: document.querySelector("#results-count"),
  athletesGrid: document.querySelector("#athletes-grid"),
  emptyState: document.querySelector("#empty-state"),
  errorState: document.querySelector("#error-state"),
  navPanelButton: document.querySelector("#nav-panel-button"),
  navAthletesButton: document.querySelector("#nav-athletes-button"),
  navTeamsButton: document.querySelector("#nav-teams-button"),
  navCalendarButton: document.querySelector("#nav-calendar-button"),
  navPhysiotherapyButton: document.querySelector("#nav-physiotherapy-button"),
  navAttendanceButton: document.querySelector("#nav-attendance-button"),
  navRiskButton: document.querySelector("#nav-risk-button"),
  quickRiskButton: document.querySelector("#quick-risk-button"),
  navScienceButton: document.querySelector("#nav-science-button"),
  quickScienceButton: document.querySelector("#quick-science-button"),
  navPainmapButton: document.querySelector("#nav-painmap-button"),
  navSnapshotsButton: document.querySelector("#nav-snapshots-button"),
  topbarEyebrow: document.querySelector("#topbar-eyebrow"),
  topbarTitle: document.querySelector("#topbar-title"),
  topbarActions: document.querySelector("#topbar-actions"),
  panelWorkspace: document.querySelector("#panel-workspace"),
  riskBanner: document.querySelector("#risk-banner"),
  riskBannerTitle: document.querySelector("#risk-banner-title"),
  riskBannerDesc: document.querySelector("#risk-banner-desc"),
  riskBannerAction: document.querySelector("#risk-banner-action"),
  riskWorkspace: document.querySelector("#risk-workspace"),
  painmapWorkspace: document.querySelector("#painmap-workspace"),
  snapshotsWorkspace: document.querySelector("#snapshots-workspace"),
  riskUpdatedAt: document.querySelector("#risk-updated-at"),
  riskRefreshBtn: document.querySelector("#risk-refresh-btn"),
  riskStats: document.querySelector("#risk-stats"),
  riskSearch: document.querySelector("#risk-search"),
  riskModalityFilter: document.querySelector("#risk-modality-filter"),
  riskCategoryFilter: document.querySelector("#risk-category-filter"),
  riskLevelFilter: document.querySelector("#risk-level-filter"),
  riskResultsCount: document.querySelector("#risk-results-count"),
  riskCardsGrid: document.querySelector("#risk-cards-grid"),
  riskEmptyState: document.querySelector("#risk-empty-state"),
  calendarWorkspace: document.querySelector("#calendar-workspace"),
  physiotherapyWorkspace: document.querySelector("#physiotherapy-workspace"),
  scienceWorkspace: document.querySelector("#science-workspace"),
  physiotherapyUpdatedAt: document.querySelector("#physiotherapy-updated-at"),
  physiotherapyRefresh: document.querySelector("#physiotherapy-refresh"),
  physiotherapySearch: document.querySelector("#physiotherapy-search"),
  physiotherapyModality: document.querySelector("#physiotherapy-modality"),
  physiotherapyTeam: document.querySelector("#physiotherapy-team"),
  physiotherapySeverity: document.querySelector("#physiotherapy-severity"),
  physiotherapyStats: document.querySelector("#physiotherapy-stats"),
  physiotherapyResultsCount: document.querySelector("#physiotherapy-results-count"),
  physiotherapyState: document.querySelector("#physiotherapy-state"),
  physiotherapyList: document.querySelector("#physiotherapy-list"),
  attendanceWorkspace: document.querySelector("#attendance-workspace"),
  attendanceUpdatedAt: document.querySelector("#attendance-updated-at"),
  attendanceRefresh: document.querySelector("#attendance-refresh"),
  attendanceSearch: document.querySelector("#attendance-search"),
  attendanceModality: document.querySelector("#attendance-modality"),
  attendanceTeam: document.querySelector("#attendance-team"),
  attendanceMatch: document.querySelector("#attendance-match"),
  attendanceStats: document.querySelector("#attendance-stats"),
  attendanceResultsCount: document.querySelector("#attendance-results-count"),
  attendanceState: document.querySelector("#attendance-state"),
  attendanceList: document.querySelector("#attendance-list"),
  calendarTeamSelect: document.querySelector("#calendar-team-select"),
  trainingCalendarView: document.querySelector("#training-calendar-view"),
  template: document.querySelector("#athlete-card-template"),
  detail: document.querySelector("#athlete-detail"),
  detailPlaceholder: document.querySelector("#detail-placeholder"),
  detailContent: document.querySelector("#detail-content"),
  detailCategory: document.querySelector("#detail-category"),
  detailName: document.querySelector("#detail-name"),
  detailSubtitle: document.querySelector("#detail-subtitle"),
  detailHighlights: document.querySelector("#detail-highlights"),
  teamSelect: document.querySelector("#team-select"),
  athleteModeButton: document.querySelector("#athlete-mode-button"),
  teamModeButton: document.querySelector("#team-mode-button"),
  timelineTitle: document.querySelector("#timeline-title"),
  profileTitle: document.querySelector("#profile-title"),
  distributionTitle: document.querySelector("#distribution-title"),
  sampleTitle: document.querySelector("#sample-title"),
  timelineCanvas: document.querySelector("#timeline-chart"),
  profileCanvas: document.querySelector("#profile-chart"),
  distributionCanvas: document.querySelector("#distribution-chart"),
  sampleCanvas: document.querySelector("#sample-chart"),
  timelinePeriod: document.querySelector("#timeline-period"),
  profilePeriod: document.querySelector("#profile-period"),
  distributionPeriod: document.querySelector("#distribution-period"),
  samplePeriod: document.querySelector("#sample-period"),
  sampleMetric: document.querySelector("#sample-metric"),
  timelineMetrics: document.querySelector("#timeline-metrics"),
  profileMetrics: document.querySelector("#profile-metrics"),
  distributionMetrics: document.querySelector("#distribution-metrics"),
  distributionReport: document.querySelector("#distribution-report"),
  trainingPanel: document.querySelector("#training-panel"),
  trainingList: document.querySelector("#training-list"),
  trainingDetail: document.querySelector("#training-calendar-detail"),
  staffDrawer: document.querySelector("#staff-drawer"),
  staffOpenButton: document.querySelector("#staff-open-button"),
  staffCloseButton: document.querySelector("#staff-close-button"),
  staffCloseBackdrop: document.querySelector("#staff-close-backdrop"),
  staffModalityFilter: document.querySelector("#staff-modality-filter"),
  staffAttentionList: document.querySelector("#staff-attention-list"),
};

if (!DEPLOYMENT.reportsEnabled) {
  elements.exportMenu?.classList.add("hidden");
}

function isAuthenticated() {
  return sessionStorage.getItem(LOGIN_SESSION_KEY) === "true";
}

function showDashboard() {
  elements.loginScreen.classList.add("hidden");
  elements.appShell.classList.remove("hidden");
  loadAthletes();
}

function showLogin() {
  elements.appShell.classList.add("hidden");
  elements.loginScreen.classList.remove("hidden");
  elements.loginPassword.value = "";
  elements.loginUser.focus();
}

function handleLogin(event) {
  event.preventDefault();

  const user = elements.loginUser.value.trim().toLowerCase();
  const password = elements.loginPassword.value;

  if (user === LOGIN_USER && password === LOGIN_PASSWORD) {
    sessionStorage.setItem(LOGIN_SESSION_KEY, "true");
    elements.loginError.classList.add("hidden");
    showDashboard();
    return;
  }

  elements.loginError.classList.remove("hidden");
  elements.loginPassword.value = "";
  elements.loginPassword.focus();
}

function handleLogout() {
  sessionStorage.removeItem(LOGIN_SESSION_KEY);
  showLogin();
}

function loadTrainingChecks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveTrainingChecks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.trainingChecks));
}

function roundNumber(value, digits = 1) {
  if (!Number.isFinite(value)) {
    return null;
  }

  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function average(values) {
  const validValues = values.filter((value) => Number.isFinite(value));
  if (!validValues.length) {
    return null;
  }

  return validValues.reduce((total, value) => total + value, 0) / validValues.length;
}

function standardDeviation(values) {
  const validValues = values.filter((value) => Number.isFinite(value));
  if (validValues.length < 2) {
    return null;
  }

  const mean = average(validValues);
  const variance =
    validValues.reduce((total, value) => total + (value - mean) ** 2, 0) /
    (validValues.length - 1);

  return Math.sqrt(variance);
}

function skewness(values) {
  const validValues = values.filter((value) => Number.isFinite(value));
  if (validValues.length < 3) {
    return null;
  }

  const mean = average(validValues);
  const sd = standardDeviation(validValues);

  if (!Number.isFinite(sd) || sd === 0) {
    return 0;
  }

  const n = validValues.length;
  return validValues.reduce((total, value) => total + ((value - mean) / sd) ** 3, 0) / n;
}

function kurtosisExcess(values) {
  const validValues = values.filter((value) => Number.isFinite(value));
  if (validValues.length < 4) {
    return null;
  }

  const mean = average(validValues);
  const sd = standardDeviation(validValues);

  if (!Number.isFinite(sd) || sd === 0) {
    return 0;
  }

  const n = validValues.length;
  return (
    validValues.reduce((total, value) => total + ((value - mean) / sd) ** 4, 0) / n - 3
  );
}

function erfApproximation(value) {
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y =
    1 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp(-x * x);

  return sign * y;
}

function normalCdf(value, mean, sd) {
  if (!Number.isFinite(sd) || sd <= 0) {
    return null;
  }

  return 0.5 * (1 + erfApproximation((value - mean) / (sd * Math.sqrt(2))));
}

function logNormalCdf(value, meanLog, sdLog) {
  if (value <= 0 || !Number.isFinite(sdLog) || sdLog <= 0) {
    return null;
  }

  return normalCdf(Math.log(value), meanLog, sdLog);
}

function uniformCdf(value, minValue, maxValue) {
  if (!Number.isFinite(minValue) || !Number.isFinite(maxValue) || maxValue <= minValue) {
    return null;
  }

  if (value <= minValue) {
    return 0;
  }

  if (value >= maxValue) {
    return 1;
  }

  return (value - minValue) / (maxValue - minValue);
}

function ksStatistic(values, cdfFunction) {
  const sortedValues = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);

  if (!sortedValues.length) {
    return null;
  }

  let maxDistance = 0;
  const n = sortedValues.length;

  sortedValues.forEach((value, index) => {
    const empiricalTop = (index + 1) / n;
    const empiricalBottom = index / n;
    const theoretical = cdfFunction(value);

    if (!Number.isFinite(theoretical)) {
      return;
    }

    maxDistance = Math.max(
      maxDistance,
      Math.abs(empiricalTop - theoretical),
      Math.abs(empiricalBottom - theoretical)
    );
  });

  return roundNumber(maxDistance, 3);
}

function describeFitStrength(statistic) {
  if (!Number.isFinite(statistic)) {
    return "insuficiente";
  }

  if (statistic <= 0.08) {
    return "forte";
  }

  if (statistic <= 0.14) {
    return "moderado";
  }

  return "fraco";
}

function evaluateDistributionFits(values) {
  const validValues = values.filter((value) => Number.isFinite(value));

  if (validValues.length < 5) {
    return {
      bestFit: null,
      candidates: [],
      skewness: roundNumber(skewness(validValues), 2),
      kurtosis: roundNumber(kurtosisExcess(validValues), 2),
      sampleSize: validValues.length,
    };
  }

  const mean = average(validValues);
  const sd = standardDeviation(validValues);
  const logValues = validValues.filter((value) => value > 0).map((value) => Math.log(value));
  const meanLog = average(logValues);
  const sdLog = standardDeviation(logValues);
  const minValue = Math.min(...validValues);
  const maxValue = Math.max(...validValues);

  const candidates = [];

  if (Number.isFinite(mean) && Number.isFinite(sd) && sd > 0) {
    candidates.push({
      name: "Normal",
      statistic: ksStatistic(validValues, (value) => normalCdf(value, mean, sd)),
      details: `média ${roundNumber(mean, 2)} · desvio ${roundNumber(sd, 2)}`,
    });
  }

  if (logValues.length === validValues.length && sdLog > 0) {
    candidates.push({
      name: "Log-normal",
      statistic: ksStatistic(validValues, (value) => logNormalCdf(value, meanLog, sdLog)),
      details: `média log ${roundNumber(meanLog, 2)} · desvio log ${roundNumber(sdLog, 2)}`,
    });
  }

  if (maxValue > minValue) {
    candidates.push({
      name: "Uniforme",
      statistic: ksStatistic(validValues, (value) => uniformCdf(value, minValue, maxValue)),
      details: `min ${roundNumber(minValue, 2)} · max ${roundNumber(maxValue, 2)}`,
    });
  }

  const ranked = candidates
    .filter((candidate) => Number.isFinite(candidate.statistic))
    .sort((left, right) => left.statistic - right.statistic)
    .map((candidate) => ({
      ...candidate,
      strength: describeFitStrength(candidate.statistic),
    }));

  return {
    bestFit: ranked[0] || null,
    candidates: ranked,
    skewness: roundNumber(skewness(validValues), 2),
    kurtosis: roundNumber(kurtosisExcess(validValues), 2),
    sampleSize: validValues.length,
  };
}

function buildHistogram(values, metricKey) {
  const validValues = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);

  if (!validValues.length) {
    return {
      labels: [],
      counts: [],
    };
  }

  const minValue = Math.min(...validValues);
  const maxValue = Math.max(...validValues);
  const targetBins = Math.min(8, Math.max(4, Math.round(Math.sqrt(validValues.length))));
  const range = maxValue - minValue || 1;
  const binWidth = metricKey === "painLevel" ? 1 : Math.max(0.5, range / targetBins);
  const start =
    metricKey === "painLevel" ? Math.floor(minValue) : Math.floor(minValue / binWidth) * binWidth;
  const end = metricKey === "painLevel" ? Math.ceil(maxValue) + 1 : maxValue + binWidth;

  const bins = [];
  for (let edge = start; edge < end; edge += binWidth) {
    bins.push({
      start: edge,
      end: edge + binWidth,
      count: 0,
    });
  }

  validValues.forEach((value) => {
    const index = Math.min(
      bins.length - 1,
      Math.max(0, Math.floor((value - start) / binWidth))
    );
    bins[index].count += 1;
  });

  return {
    labels: bins.map((bin) =>
      metricKey === "painLevel"
        ? `${roundNumber(bin.start, 0)}`
        : `${roundNumber(bin.start, 1)}-${roundNumber(bin.end, 1)}`
    ),
    counts: bins.map((bin) => bin.count),
  };
}

function percentile(values, target) {
  const validValues = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);

  if (!validValues.length || !Number.isFinite(target)) {
    return null;
  }

  const lessThan = validValues.filter((value) => value < target).length;
  const equalTo = validValues.filter((value) => value === target).length;
  return roundNumber(((lessThan + equalTo * 0.5) / validValues.length) * 100, 0);
}

function quantile(values, ratio) {
  const validValues = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);

  if (!validValues.length) {
    return null;
  }

  if (validValues.length === 1) {
    return validValues[0];
  }

  const index = (validValues.length - 1) * ratio;
  const lowerIndex = Math.floor(index);
  const upperIndex = Math.ceil(index);
  const weight = index - lowerIndex;

  if (lowerIndex === upperIndex) {
    return validValues[lowerIndex];
  }

  return validValues[lowerIndex] * (1 - weight) + validValues[upperIndex] * weight;
}

function buildDistributionSummary(values) {
  return {
    p25: roundNumber(quantile(values, 0.25)),
    median: roundNumber(quantile(values, 0.5)),
    p75: roundNumber(quantile(values, 0.75)),
  };
}

function normalizeToken(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function getMetricByKey(metricKey) {
  return METRICS.find((metric) => metric.key === metricKey);
}

function getModalityDefById(modalityId) {
  return MODALITY_DEFS.find((item) => item.id === modalityId) || null;
}

function inferModalityId(category) {
  const token = normalizeToken(category);
  const modality = MODALITY_DEFS.find((item) =>
    item.matchers.some((matcher) => token.includes(normalizeToken(matcher)))
  );

  return modality?.id || "outras";
}

function inferModalityLabel(category) {
  return getModalityDefById(inferModalityId(category))?.label || "Outras";
}

function computeRecoveryFromEntry(entry) {
  return OlympicoAnalysis.computeRecoveryScore(entry);
}

function hydrateAthletes(athletes) {
  return athletes.map((athlete) => {
    const entries = athlete.entries.map((entry) => ({
      ...entry,
      recoveryScore: computeRecoveryFromEntry(entry),
    }));
    const latest = {
      ...athlete.latest,
      recoveryScore: computeRecoveryFromEntry(athlete.latest),
    };

    return {
      ...athlete,
      entries,
      latest,
      modalityId: inferModalityId(athlete.category),
      modalityLabel: inferModalityLabel(athlete.category),
      trendAverage: roundNumber(athlete.trendAverage),
    };
  });
}

function getSelectedAthlete() {
  return state.athletes.find((athlete) => athlete.id === state.selectedAthleteId) || null;
}

function getActiveTeam() {
  const selectedAthlete = getSelectedAthlete();
  if (state.selectedTeam) {
    return state.selectedTeam;
  }
  if (selectedAthlete) {
    return selectedAthlete.category;
  }
  return state.categories[0] || "";
}

function filterEntriesByPeriod(entries, period) {
  if (period === "all") {
    return entries;
  }

  if (period === "latest") {
    return entries.slice(0, 1);
  }

  const days = Number(period);
  const latestTimestamp = state.updatedAt ? Date.parse(state.updatedAt) : Date.now();
  const threshold = latestTimestamp - days * 24 * 60 * 60 * 1000;

  return entries.filter((entry) => {
    const timestamp = entry.timestampIso ? Date.parse(entry.timestampIso) : null;
    return Number.isFinite(timestamp) && timestamp >= threshold;
  });
}

function getMetricValue(entry, metricKey) {
  if (!entry) return null;
  if (metricKey === "hooperIndex") {
    const hooper = OlympicoAnalysis.computeHooperIndex(entry);
    return hooper?.total ?? null;
  }
  return entry[metricKey];
}

function getMetricDisplayValue(entry, metricKey) {
  const value = getMetricValue(entry, metricKey);

  if (!Number.isFinite(value)) {
    return null;
  }

  if (metricKey === "painLevel") {
    return roundNumber(value / 2, 2);
  }

  return value;
}

function getMetricDisplayMax(metricKey) {
  if (metricKey === "hooperIndex") return 20;
  if (metricKey === "acwr") return 3;
  if (metricKey === "zScore") return 4;
  return metricKey === "painLevel" ? 5 : getMetricByKey(metricKey)?.max || 5;
}

function getLineChartRange(metricKeys) {
  const hasHooper = metricKeys.includes("hooperIndex");
  const hasZ = metricKeys.includes("zScore");
  const maxValues = metricKeys.map((k) => getMetricDisplayMax(k));
  const maxValue = Math.max(...maxValues, 5);
  return {
    min: hasZ ? -3 : 0,
    max: hasHooper ? 20 : maxValue,
    stepSize: hasHooper ? 4 : maxValue <= 5 ? 1 : 2,
  };
}

function aggregateEntries(entries, metricKey) {
  return average(entries.map((entry) => getMetricValue(entry, metricKey)));
}

function buildRollingWindowValues(entries, metricKey, windowSize = 3) {
  if (!Array.isArray(entries) || entries.length < windowSize) {
    return [];
  }

  const chronological = entries.slice().reverse();
  const values = [];

  for (let index = 0; index <= chronological.length - windowSize; index += 1) {
    const windowEntries = chronological.slice(index, index + windowSize);
    const windowValues = windowEntries.map((entry) => getMetricValue(entry, metricKey));

    if (windowValues.every((value) => Number.isFinite(value))) {
      values.push(roundNumber(average(windowValues), 2));
    }
  }

  return values;
}

function getCurrentMovingAverage(entries, metricKey, windowSize = 3) {
  if (!Array.isArray(entries) || entries.length < windowSize) {
    return null;
  }

  const recentEntries = entries.slice(0, windowSize);
  const values = recentEntries.map((entry) => getMetricValue(entry, metricKey));

  if (!values.every((value) => Number.isFinite(value))) {
    return null;
  }

  return roundNumber(average(values), 2);
}

function classifyPercentileBand(percentileValue) {
  if (!Number.isFinite(percentileValue)) {
    return "Sem base";
  }

  if (percentileValue >= 85) {
    return "Muito alta";
  }

  if (percentileValue >= 65) {
    return "Alta";
  }

  if (percentileValue >= 35) {
    return "Habitual";
  }

  if (percentileValue >= 15) {
    return "Baixa";
  }

  return "Muito baixa";
}

function buildAthleteLoadBaseline(athlete) {
  const personal = OlympicoAnalysis.personalBaseline(athlete, "loadScore");
  const eligible = OlympicoAnalysis.getAnalysisEligibleAthletes(getAthletesByTeam(athlete.category), state.updatedAt);
  const teamValues = eligible.map((item) => OlympicoAnalysis.personalBaseline(item, "loadScore").current).filter(Number.isFinite);
  const teamPercentile = teamValues.length >= OlympicoAnalysis.ANALYSIS_CONFIG.minTeamPercentileN
    ? percentile(teamValues, personal.current) : null;
  return {
    currentMovingAverage: personal.current,
    ownPercentile: personal.percentile,
    ownBand: classifyPercentileBand(personal.percentile),
    teamPercentile,
    teamBand: classifyPercentileBand(teamPercentile),
    baselineCount: personal.baselineCount,
  };
}

function buildTeamLoadBaseline(teamName) {
  const teamAthletes = OlympicoAnalysis.getAnalysisEligibleAthletes(getAthletesByTeam(teamName), state.updatedAt, { days: OlympicoAnalysis.ANALYSIS_CONFIG.reportWeekDays });
  const currentMovingAverages = teamAthletes
    .map((athlete) => getCurrentMovingAverage(athlete.entries, "loadScore", 3))
    .filter((value) => Number.isFinite(value));

  const currentTeamAverage = roundNumber(average(currentMovingAverages), 2);

  const teamTimeline = new Map();
  teamAthletes.forEach((athlete) => {
    const chronological = athlete.entries.slice().reverse();
    chronological.forEach((entry) => {
      const key = entry.reportedDate || entry.timestampDisplay || entry.timestampIso;
      if (!teamTimeline.has(key)) {
        const sortValue = entry.timestampIso ? Date.parse(entry.timestampIso) : Date.parse(key) || 0;
        teamTimeline.set(key, { sortValue, values: [] });
      }
      const value = getMetricValue(entry, "loadScore");
      if (Number.isFinite(value)) {
        teamTimeline.get(key).values.push(value);
      }
    });
  });

  const teamAggregatedSeries = Array.from(teamTimeline.values())
    .sort((left, right) => left.sortValue - right.sortValue)
    .map((item) => roundNumber(average(item.values), 2))
    .filter((value) => Number.isFinite(value));

  const teamBaselineSeries = buildRollingWindowValues(
    teamAggregatedSeries.slice().reverse().map((value) => ({ loadScore: value })),
    "loadScore",
    3
  );

  const clubCurrentTeamAverages = state.categories
    .map((category) => {
      const values = OlympicoAnalysis.getAnalysisEligibleAthletes(getAthletesByTeam(category), state.updatedAt, { days: OlympicoAnalysis.ANALYSIS_CONFIG.reportWeekDays })
        .map((athlete) => getCurrentMovingAverage(athlete.entries, "loadScore", 3))
        .filter((value) => Number.isFinite(value));
      return roundNumber(average(values), 2);
    })
    .filter((value) => Number.isFinite(value));

  const historicalWindows = teamBaselineSeries.slice(0, -1);
  const teamHistoryPercentile = historicalWindows.length >= OlympicoAnalysis.ANALYSIS_CONFIG.minPersonalBaselineWindows
    ? percentile(historicalWindows, currentTeamAverage) : null;
  const clubPercentile = percentile(clubCurrentTeamAverages, currentTeamAverage);

  return {
    currentTeamAverage,
    teamHistoryPercentile,
    teamHistoryBand: classifyPercentileBand(teamHistoryPercentile),
    clubPercentile,
    clubBand: classifyPercentileBand(clubPercentile),
    baselineCount: historicalWindows.length,
  };
}

function aggregateAthlete(athlete, metricKey, period) {
  const entries = filterEntriesByPeriod(athlete.entries, period);
  return aggregateEntries(entries, metricKey);
}

function getAthletesByTeam(teamName) {
  return state.athletes.filter((athlete) => athlete.category === teamName);
}

function getTeamDistribution(teamName, metricKey, period) {
  return (period === "all" ? getAthletesByTeam(teamName) : OlympicoAnalysis.getAnalysisEligibleAthletes(getAthletesByTeam(teamName), state.updatedAt))
    .map((athlete) => aggregateAthlete(athlete, metricKey, period))
    .filter((value) => Number.isFinite(value));
}

function getBaseDistribution(metricKey, period) {
  return (period === "all" ? state.athletes : OlympicoAnalysis.getAnalysisEligibleAthletes(state.athletes, state.updatedAt))
    .map((athlete) => aggregateAthlete(athlete, metricKey, period))
    .filter((value) => Number.isFinite(value));
}

function getDescriptiveTeamPercentile(teamName, metricKey, period, athlete) {
  const values = getTeamDistribution(teamName, metricKey, period);
  if (values.length < OlympicoAnalysis.ANALYSIS_CONFIG.minTeamPercentileN ||
      !OlympicoAnalysis.getAnalysisEligibleAthletes([athlete], state.updatedAt).length) return null;
  return percentile(values, aggregateAthlete(athlete, metricKey, period));
}

function getTeamAggregate(teamName, metricKey, period) {
  return average(getTeamDistribution(teamName, metricKey, period));
}

function getAllTeamsAggregate(metricKey, period) {
  return state.categories
    .map((category) => getTeamAggregate(category, metricKey, period))
    .filter((value) => Number.isFinite(value));
}

function formatRatio(value, max = 5) {
  if (!Number.isFinite(value)) {
    return "Sem base";
  }
  return `${roundNumber(value, 1)}/${max}`;
}

function formatPercentile(value) {
  if (!Number.isFinite(value)) {
    return "Sem base";
  }
  return `${value}%`;
}

function formatEntryDate(entry) {
  return entry.reportedDate || entry.timestampDisplay || "Sem data";
}

function formatPeriodLabel(period) {
  if (period === "all") {
    return "todo o histórico";
  }

  const days = Number(period);
  return Number.isFinite(days) ? `${days} dias` : "período recente";
}

function getTrainingCheckKey(teamName, dateLabel) {
  return `${teamName}__${dateLabel}`;
}

function isTrainingChecked(teamName, dateLabel) {
  return Boolean(state.trainingChecks[getTrainingCheckKey(teamName, dateLabel)]);
}

function setTrainingChecked(teamName, dateLabel, checked) {
  const key = getTrainingCheckKey(teamName, dateLabel);
  if (checked) {
    state.trainingChecks[key] = true;
  } else {
    delete state.trainingChecks[key];
  }
  saveTrainingChecks();
}

function filterAthletes() {
  const search = state.filters.search.trim().toLowerCase();

  return state.athletes.filter((athlete) => {
    const matchesSearch =
      !search ||
      athlete.name.toLowerCase().includes(search) ||
      athlete.category.toLowerCase().includes(search);
    const matchesTeam = !state.filters.category || athlete.category === state.filters.category;
    return matchesSearch && matchesTeam;
  });
}

function computeCardSummary(athlete) {
  const baseline = buildAthleteLoadBaseline(athlete);
  const eligible = OlympicoAnalysis.getAnalysisEligibleAthletes([athlete], state.updatedAt).length > 0;
  return {
    teamPercentile: baseline.teamPercentile,
    text: eligible
      ? `Desgaste ${formatRatio(baseline.currentMovingAverage)} · Média das 3 últimas respostas · ${baseline.ownPercentile === null ? "Base histórica insuficiente" : `${baseline.ownBand.toLowerCase()} no padrão pessoal`}`
      : "Sem check-in recente para comparação atual · histórico disponível",
  };
}

function renderStaffDrawer() {
  const filtered = state.staffModality === "all"
    ? state.athletes : state.athletes.filter((athlete) => athlete.modalityId === state.staffModality);
  const items = OlympicoAnalysis.buildAttentionItems(filtered, state.updatedAt);
  elements.staffAttentionList.innerHTML = items.length ? items.map((item) => `
    <article class="staff-item staff-item--${item.tone}">
      <div>
        <h4>${escapeHtml(item.athlete.name)}</h4>
        <p>${escapeHtml(item.athlete.category)} · ${item.dataQuality.recentCount} respostas recentes</p>
        <strong>${escapeHtml(item.primaryReason)}</strong>
        <small>${item.secondaryReasons.map(escapeHtml).join(" · ")}</small>
        <small>${escapeHtml(item.dataQuality.note)}</small>
      </div>
      <span class="staff-item__risk staff-item__risk--${item.tone === "watch" ? "low" : item.tone}">${escapeHtml(item.level)}</span>
    </article>`).join("") : '<div class="staff-empty">Nenhum atleta atende aos critérios de atenção na semana.</div>';
}

function openStaffDrawer() {
  state.staffReturnFocus = document.activeElement;
  state.staffDrawerOpen = true;
  elements.staffDrawer.classList.remove("hidden");
  elements.staffDrawer.setAttribute("aria-hidden", "false");
  renderStaffDrawer();
  elements.staffCloseButton.focus();
}

function closeStaffDrawer() {
  state.staffDrawerOpen = false;
  elements.staffDrawer.classList.add("hidden");
  elements.staffDrawer.setAttribute("aria-hidden", "true");
  if (state.staffReturnFocus instanceof HTMLElement) {
    state.staffReturnFocus.focus();
  }
  state.staffReturnFocus = null;
}

function handleStaffDrawerKeydown(event) {
  if (!state.staffDrawerOpen) return;

  if (event.key === "Escape") {
    event.preventDefault();
    closeStaffDrawer();
    return;
  }

  if (event.key !== "Tab") return;

  const focusable = Array.from(
    elements.staffDrawer.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((element) => !element.closest(".hidden"));

  if (!focusable.length) {
    event.preventDefault();
    elements.staffCloseButton.focus();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function getActivitySummaryNote() {
  const recent = state.athletes.filter((athlete) => athlete.activityStatus === "active").length;
  const inactive = state.athletes.filter((athlete) => athlete.activityStatus === "inactive").length;
  const unverified = state.athletes.filter((athlete) => athlete.activityStatus === "unverified").length;
  return unverified
    ? `${recent} recentes Â· ${unverified} a confirmar`
    : `${recent} ativos Â· ${inactive} inativos`;
}

function renderStatsLegacy() {
  const activeTeam = getActiveTeam();
  const teamAthletes = activeTeam ? getAthletesByTeam(activeTeam) : [];
  const globalLoadValues = getBaseDistribution("loadScore", "latest");
  const teamLoadValues = activeTeam ? getTeamDistribution(activeTeam, "loadScore", "latest") : [];
  const globalSummary = buildDistributionSummary(globalLoadValues);
  const teamSummary = buildDistributionSummary(teamLoadValues);
  const lowRecoveryCount = state.athletes.filter(
    (athlete) => Number.isFinite(athlete.latest.recoveryScore) && athlete.latest.recoveryScore <= 2.5
  ).length;

  const cards = [
    {
      label: "Atletas na base",
      value: state.athletes.length,
      note: getActivitySummaryNote(),
    },
    {
      label: "Equipe em foco",
      value: teamAthletes.length || 0,
      note: activeTeam || "Sem equipe selecionada",
    },
    {
      label: "Faixa central global",
      value:
        globalSummary.p25 !== null && globalSummary.p75 !== null
          ? `${formatRatio(globalSummary.p25)} a ${formatRatio(globalSummary.p75)}`
          : "Sem base",
      note: `Mediana global ${formatRatio(globalSummary.median)}`,
    },
    {
      label: "Recuperação baixa",
      value: `${lowRecoveryCount}`,
      note:
        teamSummary.p25 !== null && teamSummary.p75 !== null
          ? `Equipe ${formatRatio(teamSummary.p25)} a ${formatRatio(teamSummary.p75)}`
          : "Sem base",
    },
  ];

  elements.stats.innerHTML = cards
    .map(
      (card) => `
        <article>
          <p>${card.label}</p>
          <strong>${card.value}</strong>
          <span>${card.note}</span>
        </article>
      `
    )
    .join("");
}

function renderStats() {
  const activeTeam = getActiveTeam();
  const teamAthletes = activeTeam ? getAthletesByTeam(activeTeam) : [];
  const selectedAthlete = getSelectedAthlete();
  const athleteBaseline = selectedAthlete ? buildAthleteLoadBaseline(selectedAthlete) : null;
  const teamBaseline = activeTeam ? buildTeamLoadBaseline(activeTeam) : null;
  const globalLoadValues = getBaseDistribution("loadScore", "latest");
  const globalSummary = buildDistributionSummary(globalLoadValues);

  const cards = [
    {
      label: "Atletas na base",
      value: state.athletes.length,
      note: getActivitySummaryNote(),
    },
    {
      label: "Equipe em foco",
      value: teamAthletes.length || 0,
      note: teamBaseline
        ? `${activeTeam} · Média 3 respostas ${formatRatio(teamBaseline.currentTeamAverage)}`
        : activeTeam || "Sem equipe selecionada",
    },
    {
      label: "Padrão pessoal",
      value: athleteBaseline && selectedAthlete && OlympicoAnalysis.getAnalysisEligibleAthletes([selectedAthlete], state.updatedAt).length ? formatRatio(athleteBaseline.currentMovingAverage) : "Sem dado atual",
      note: athleteBaseline
        ? athleteBaseline.ownPercentile === null ? "Base histórica insuficiente" : `${athleteBaseline.ownBand} · P ${formatPercentile(athleteBaseline.ownPercentile)}`
        : "Selecione um atleta para leitura pessoal",
    },
    {
      label: "Contexto histórico da equipe",
      value: teamBaseline ? teamBaseline.teamHistoryPercentile === null ? "Base histórica insuficiente" : formatPercentile(teamBaseline.teamHistoryPercentile) : "Sem base",
      note: teamBaseline
        ? `${teamBaseline.teamHistoryBand} · ${teamBaseline.baselineCount} janelas anteriores`
        : `Faixa global ${formatRatio(globalSummary.p25)} a ${formatRatio(globalSummary.p75)}`,
    },
  ];

  elements.stats.innerHTML = cards
    .map(
      (card) => `
        <article>
          <p>${card.label}</p>
          <strong>${card.value}</strong>
          <span>${card.note}</span>
        </article>
      `
    )
    .join("");
}

function populateCategorySelects() {
  elements.categoryFilter.innerHTML =
    '<option value="">Todas</option>' +
    state.categories.map((category) => `<option value="${category}">${category}</option>`).join("");
  elements.categoryFilter.value = state.filters.category;

  elements.teamSelect.innerHTML = state.categories
    .map((category) => `<option value="${category}">${category}</option>`)
    .join("");
  elements.calendarTeamSelect.innerHTML = state.categories
    .map((category) => `<option value="${category}">${category}</option>`)
    .join("");
  if (state.selectedTeam) {
    elements.teamSelect.value = state.selectedTeam;
    elements.calendarTeamSelect.value = state.selectedTeam;
  }

  elements.staffModalityFilter.innerHTML =
    '<option value="all">Todas</option>' +
    MODALITY_DEFS.map(
      (item) => `<option value="${item.id}">${item.label}</option>`
    ).join("");
  elements.staffModalityFilter.value = state.staffModality;
}

function renderExportButtons() {
  if (!DEPLOYMENT.reportsEnabled) {
    elements.exportMenu?.classList.add("hidden");
    elements.exportButtons.innerHTML = "";
    return;
  }

  elements.exportMenu?.classList.remove("hidden");
  elements.exportButtons.innerHTML = `
    <div class="export-menu__group export-menu__group--weekly">
      <strong>Pacote semanal</strong>
      <button class="export-menu__button export-menu__button--weekly" type="button" data-weekly-report>
        Gerar relatório semanal
      </button>
    </div>
  ` + MODALITY_DEFS.map(
    (item) => {
      const teams = getTeamsByModality(item.id);
      return `
        <div class="export-menu__group">
          <strong>${item.label}</strong>
          <button class="export-menu__button" type="button" data-modality="${item.id}">
            Todas equipes
          </button>
          <div class="export-menu__teams">
            ${teams
              .map(
                (teamName) => `
                  <button class="export-menu__button export-menu__button--team" type="button" data-modality="${item.id}" data-team="${teamName}">
                    ${teamName}
                  </button>
                `
              )
              .join("")}
          </div>
        </div>
      `;
    }
  ).join("");

  elements.exportButtons.querySelector("[data-weekly-report]")?.addEventListener("click", exportWeeklyReportKit);

  elements.exportButtons.querySelectorAll("[data-modality]").forEach((button) => {
    button.addEventListener("click", async () => {
      const modalityId = button.dataset.modality;
      await exportModalityPdf(modalityId, button.dataset.team || "");
    });
  });
}

function setExportButtonsBusy(isBusy) {
  elements.exportButtons.querySelectorAll("button").forEach((button) => {
    button.disabled = isBusy;
  });
}

function buildMetricCheckboxes(container, selectedKeys, name) {
  container.innerHTML = METRICS.map(
    (metric) => `
      <label class="check-item">
        <input type="checkbox" name="${name}" value="${metric.key}" ${
          selectedKeys.includes(metric.key) ? "checked" : ""
        } />
        <span>${metric.label}</span>
      </label>
    `
  ).join("");
}

function renderControls() {
  elements.timelinePeriod.value = state.controls.timeline.period;
  elements.profilePeriod.value = state.controls.profile.period;
  elements.distributionPeriod.value = state.controls.distribution.period;
  elements.samplePeriod.value = state.controls.sample.period;
  elements.sampleMetric.innerHTML = METRICS.map(
    (metric) =>
      `<option value="${metric.key}" ${
        metric.key === state.controls.sample.metric ? "selected" : ""
      }>${metric.label}</option>`
  ).join("");

  buildMetricCheckboxes(elements.timelineMetrics, state.controls.timeline.metrics, "timeline-metric");
  buildMetricCheckboxes(elements.profileMetrics, state.controls.profile.metrics, "profile-metric");
  buildMetricCheckboxes(
    elements.distributionMetrics,
    state.controls.distribution.metrics,
    "distribution-metric"
  );
}

function setModeButtonState() {
  elements.athleteModeButton.classList.toggle("is-active", state.viewMode === "athlete");
  elements.teamModeButton.classList.toggle("is-active", state.viewMode === "team");
  elements.athleteModeButton.setAttribute("aria-selected", String(state.viewMode === "athlete"));
  elements.teamModeButton.setAttribute("aria-selected", String(state.viewMode === "team"));
}

function destroyCharts() {
  Object.values(state.charts).forEach((chart) => {
    if (chart) {
      chart.destroy();
    }
  });

  Object.keys(state.charts).forEach((key) => {
    state.charts[key] = null;
  });
}

function createTimelineChartForAthlete(athlete) {
  const metricKeys = state.controls.timeline.metrics;
  const filteredEntries = filterEntriesByPeriod(athlete.entries, state.controls.timeline.period);
  const chronological = filteredEntries.slice().reverse();

  state.charts.timeline = new Chart(elements.timelineCanvas, {
    type: "line",
    data: {
      labels: chronological.map((entry) => entry.timestampDisplay || entry.reportedDate || "Sem data"),
      datasets: metricKeys.map((metricKey) => {
        const metric = getMetricByKey(metricKey);
        const data = chronological.map((entry) => {
          if (metricKey === "hooperIndex") {
            return OlympicoAnalysis.computeHooperIndex(entry)?.total ?? null;
          }
          if (metricKey === "acwr") {
            const subEntries = (athlete.entries || []).filter(
              (e) => Date.parse(e.timestampIso || "") <= Date.parse(entry.timestampIso || "")
            );
            return OlympicoAnalysis.calculateACWR_EWMA(subEntries, "loadScore", 3);
          }
          if (metricKey === "zScore") {
            const subEntries = (athlete.entries || []).filter(
              (e) => Date.parse(e.timestampIso || "") <= Date.parse(entry.timestampIso || "")
            );
            return OlympicoAnalysis.personalBaseline({ entries: subEntries }, "loadScore")?.zScore ?? null;
          }
          return getMetricDisplayValue(entry, metricKey);
        });

        return {
          label: metric.label,
          data,
          borderColor: metric.color,
          backgroundColor: `${metric.color}33`,
          tension: 0.35,
          spanGaps: true,
          borderWidth: 2.5,
          pointRadius: 3,
          pointHoverRadius: 5,
        };
      }),
    },
    options: buildLineOptions(metricKeys),
  });
}

function createTimelineChartForTeam(teamName) {
  const metricKeys = state.controls.timeline.metrics;
  const grouped = new Map();
  getAthletesByTeam(teamName).forEach((athlete) => {
    filterEntriesByPeriod(athlete.entries, state.controls.timeline.period).forEach((entry) => {
      const key = entry.reportedDate || entry.timestampDisplay;
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key).push({ entry, athlete });
    });
  });

  const labels = Array.from(grouped.keys()).sort((left, right) => {
    const [ld, lm, ly] = left.split("/");
    const [rd, rm, ry] = right.split("/");
    return Date.parse(`${ly}-${lm}-${ld}`) - Date.parse(`${ry}-${rm}-${rd}`);
  });

  state.charts.timeline = new Chart(elements.timelineCanvas, {
    type: "line",
    data: {
      labels,
      datasets: metricKeys.map((metricKey) => {
        const metric = getMetricByKey(metricKey);
        return {
          label: metric.label,
          data: labels.map((label) => {
            const items = grouped.get(label) || [];
            if (!items.length) return null;
            if (metricKey === "hooperIndex") {
              const hooperVals = items
                .map(({ entry }) => OlympicoAnalysis.computeHooperIndex(entry)?.total)
                .filter(Number.isFinite);
              return hooperVals.length ? roundNumber(average(hooperVals), 2) : null;
            }
            if (metricKey === "acwr") {
              const acwrVals = items
                .map(({ athlete, entry }) => {
                  const subEntries = (athlete.entries || []).filter(
                    (e) => Date.parse(e.timestampIso || "") <= Date.parse(entry.timestampIso || "")
                  );
                  return OlympicoAnalysis.calculateACWR_EWMA(subEntries, "loadScore", 3);
                })
                .filter(Number.isFinite);
              return acwrVals.length ? roundNumber(average(acwrVals), 2) : null;
            }
            if (metricKey === "zScore") {
              const zVals = items
                .map(({ athlete, entry }) => {
                  const subEntries = (athlete.entries || []).filter(
                    (e) => Date.parse(e.timestampIso || "") <= Date.parse(entry.timestampIso || "")
                  );
                  return OlympicoAnalysis.personalBaseline({ entries: subEntries }, "loadScore")?.zScore;
                })
                .filter(Number.isFinite);
              return zVals.length ? roundNumber(average(zVals), 2) : null;
            }
            return average(items.map(({ entry }) => getMetricDisplayValue(entry, metricKey)));
          }),
          borderColor: metric.color,
          backgroundColor: `${metric.color}33`,
          tension: 0.35,
          spanGaps: true,
          borderWidth: 2.5,
          pointRadius: 3,
          pointHoverRadius: 5,
        };
      }),
    },
    options: buildLineOptions(metricKeys),
  });
}

function buildLineOptions(metricKeys = []) {
  const range = getLineChartRange(metricKeys);

  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: "index",
      intersect: false,
    },
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: "#4b5878",
          usePointStyle: true,
          padding: 18,
        },
      },
      tooltip: {
        callbacks: {
          label: function (context) {
            const val = context.raw;
            if (val === null || val === undefined) return `${context.dataset.label}: N/A`;
            if (context.dataset.label.includes("ACWR")) {
              const zone = OlympicoAnalysis.getACWRZone(val);
              return `ACWR: ${val} (${zone.label})`;
            }
            if (context.dataset.label.includes("Hooper")) {
              const status = val >= 16 ? "Crítico" : val >= 14 ? "Atenção" : "Normal";
              return `Índice Hooper: ${val}/20 (${status})`;
            }
            if (context.dataset.label.includes("Z-Score")) {
              return `Z-Score: ${val > 0 ? "+" : ""}${val} σ`;
            }
            return `${context.dataset.label}: ${val}`;
          },
        },
      },
    },
    scales: {
      y: {
        min: range.min,
        max: range.max,
        ticks: {
          color: "#5f6b88",
          stepSize: range.stepSize,
        },
        grid: {
          color: "rgba(23, 29, 73, 0.1)",
        },
      },
      x: {
        ticks: {
          color: "#5f6b88",
        },
        grid: {
          display: false,
        },
      },
    },
  };
}

function normalizeForRadar(metricKey, value) {
  if (!Number.isFinite(value)) {
    return null;
  }
  if (metricKey === "hooperIndex") {
    return roundNumber((value / 20) * 5, 2);
  }
  if (metricKey === "acwr") {
    return roundNumber(Math.min(5, Math.max(0, value * 2.5)), 2);
  }
  if (metricKey === "zScore") {
    return roundNumber(Math.max(0, Math.min(5, value + 2.5)), 2);
  }
  if (metricKey === "painLevel") {
    return value / 2;
  }
  return value;
}

function createProfileChartForAthlete(athlete, teamName) {
  const metrics = state.controls.profile.metrics;

  state.charts.profile = new Chart(elements.profileCanvas, {
    type: "radar",
    data: {
      labels: metrics.map((metricKey) => getMetricByKey(metricKey).label),
      datasets: [
        {
          label: athlete.name,
          data: metrics.map((metricKey) =>
            normalizeForRadar(metricKey, aggregateAthlete(athlete, metricKey, state.controls.profile.period))
          ),
          borderColor: "#df3046",
          backgroundColor: "rgba(223, 48, 70, 0.18)",
          pointBackgroundColor: "#df3046",
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          borderWidth: 3,
        },
        {
          label: `Média ${teamName}`,
          data: metrics.map((metricKey) =>
            normalizeForRadar(metricKey, getTeamAggregate(teamName, metricKey, state.controls.profile.period))
          ),
          borderColor: "#4246a6",
          backgroundColor: "rgba(66, 70, 166, 0.14)",
          pointBackgroundColor: "#4246a6",
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          borderWidth: 3,
        },
      ],
    },
    options: buildRadarOptions(),
  });
}

function createProfileChartForTeam(teamName) {
  const metrics = state.controls.profile.metrics;

  state.charts.profile = new Chart(elements.profileCanvas, {
    type: "radar",
    data: {
      labels: metrics.map((metricKey) => getMetricByKey(metricKey).label),
      datasets: [
        {
          label: teamName,
          data: metrics.map((metricKey) =>
            normalizeForRadar(metricKey, getTeamAggregate(teamName, metricKey, state.controls.profile.period))
          ),
          borderColor: "#df3046",
          backgroundColor: "rgba(223, 48, 70, 0.18)",
          pointBackgroundColor: "#df3046",
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          borderWidth: 3,
        },
        {
          label: "Média geral",
          data: metrics.map((metricKey) =>
            normalizeForRadar(metricKey, average(state.athletes.map((athlete) => aggregateAthlete(athlete, metricKey, state.controls.profile.period))))
          ),
          borderColor: "#4246a6",
          backgroundColor: "rgba(66, 70, 166, 0.14)",
          pointBackgroundColor: "#4246a6",
          pointBorderColor: "#ffffff",
          pointBorderWidth: 2,
          borderWidth: 3,
        },
      ],
    },
    options: buildRadarOptions(),
  });
}

function buildRadarOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: "#4b5878",
          usePointStyle: true,
          padding: 18,
        },
      },
    },
    scales: {
      r: {
        min: 0,
        max: 5,
        ticks: {
          stepSize: 1,
          backdropColor: "#ffffff",
          color: "#5f6b88",
        },
        grid: {
          color: "rgba(23, 29, 73, 0.13)",
        },
        angleLines: {
          color: "rgba(23, 29, 73, 0.11)",
        },
        pointLabels: {
          color: "#3d4968",
          font: {
            size: 12,
            family: "IBM Plex Sans",
            weight: "600",
          },
        },
      },
    },
  };
}

function createDistributionChartForAthlete(athlete, teamName) {
  const metrics = state.controls.distribution.metrics;
  const period = state.controls.distribution.period;

  state.charts.distribution = new Chart(elements.distributionCanvas, {
    type: "bar",
    data: {
      labels: metrics.map((metricKey) => getMetricByKey(metricKey).label),
      datasets: [
        {
          label: "Percentil na equipe",
          data: metrics.map((metricKey) =>
            getDescriptiveTeamPercentile(teamName, metricKey, period, athlete)
          ),
          backgroundColor: "rgba(66, 70, 166, 0.92)",
          borderRadius: 999,
          borderSkipped: false,
        },
        {
          label: "Percentil na base",
          data: metrics.map((metricKey) =>
            percentile(
              getBaseDistribution(metricKey, period),
              aggregateAthlete(athlete, metricKey, period)
            )
          ),
          backgroundColor: "rgba(223, 48, 70, 0.88)",
          borderRadius: 999,
          borderSkipped: false,
        },
      ],
    },
    options: buildPercentileOptions(),
  });
}

function createDistributionChartForTeam(teamName) {
  const metrics = state.controls.distribution.metrics;
  const period = state.controls.distribution.period;

  state.charts.distribution = new Chart(elements.distributionCanvas, {
    type: "bar",
    data: {
      labels: metrics.map((metricKey) => getMetricByKey(metricKey).label),
      datasets: [
        {
          label: "Percentil entre equipes",
          data: metrics.map((metricKey) =>
            percentile(
              getAllTeamsAggregate(metricKey, period),
              getTeamAggregate(teamName, metricKey, period)
            )
          ),
          backgroundColor: "rgba(66, 70, 166, 0.92)",
          borderRadius: 999,
          borderSkipped: false,
          xAxisID: "x",
        },
        {
          label: "Dispersão interna",
          data: metrics.map((metricKey) => {
            const summary = buildDistributionSummary(getTeamDistribution(teamName, metricKey, period));
            if (summary.p25 === null || summary.p75 === null) {
              return null;
            }
            return roundNumber(summary.p75 - summary.p25, 1);
          }),
          backgroundColor: "rgba(71, 119, 201, 0.88)",
          borderRadius: 999,
          borderSkipped: false,
          xAxisID: "x1",
        },
      ],
    },
    options: {
      ...buildPercentileOptions(),
      scales: {
        x: {
          type: "linear",
          position: "bottom",
          min: 0,
          max: 100,
          ticks: {
            color: "#5f6b88",
            callback(value) {
              return `${value}%`;
            },
          },
          grid: {
            color: "rgba(23, 29, 73, 0.1)",
          },
        },
        x1: {
          type: "linear",
          position: "top",
          min: 0,
          max: 5,
          ticks: {
            color: "#5f6b88",
          },
          grid: {
            display: false,
          },
        },
        y: {
          ticks: {
            color: "#5f6b88",
          },
          grid: {
            display: false,
          },
        },
      },
    },
  });
}

function buildPercentileOptions() {
  return {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: "#4b5878",
          usePointStyle: true,
          padding: 18,
        },
      },
    },
    scales: {
      x: {
        min: 0,
        max: 100,
        ticks: {
          color: "#5f6b88",
          callback(value) {
            return `${value}%`;
          },
        },
        grid: {
          color: "rgba(23, 29, 73, 0.1)",
        },
      },
      y: {
        ticks: {
          color: "#5f6b88",
        },
        grid: {
          display: false,
        },
      },
    },
  };
}

function createSampleChart(values, metricKey) {
  const metric = getMetricByKey(metricKey);
  const histogram = buildHistogram(values, metricKey);

  state.charts.sample = new Chart(elements.sampleCanvas, {
    type: "bar",
    data: {
      labels: histogram.labels,
      datasets: [
        {
          label: "Frequência",
          data: histogram.counts,
          backgroundColor: `${metric.color}cc`,
          borderRadius: 10,
          borderSkipped: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      scales: {
        x: {
          ticks: {
            color: "#5f6b88",
          },
          title: {
            display: true,
            text: metric.label,
            color: "#4b5878",
          },
          grid: {
            display: false,
          },
        },
        y: {
          ticks: {
            color: "#5f6b88",
            precision: 0,
          },
          title: {
            display: true,
            text: "Frequência",
            color: "#4b5878",
          },
          grid: {
            color: "rgba(23, 29, 73, 0.1)",
          },
        },
      },
    },
  });
}

function renderDistributionReport(values, metricKey, scopeLabel) {
  const fit = evaluateDistributionFits(values);
  const metric = getMetricByKey(metricKey);

  if (!fit.bestFit) {
    elements.distributionReport.innerHTML =
      '<div class="distribution-report__empty">Amostra insuficiente para classificar a distribuição.</div>';
    return;
  }

  const validValues = values.filter((value) => Number.isFinite(value));
  const summary = buildDistributionSummary(validValues);
  const mean = roundNumber(average(validValues), 2);
  const sd = roundNumber(standardDeviation(validValues), 2);

  elements.distributionReport.innerHTML = `
    <div class="distribution-report__summary">
      <p class="distribution-report__eyebrow">Leitura estatística indicativa</p>
      <h4>${scopeLabel} · ${metric.label}</h4>
      <p>
        Melhor aderência: <strong>${fit.bestFit.name}</strong> · KS
        <strong>${fit.bestFit.statistic}</strong> · ajuste
        <strong>${fit.bestFit.strength}</strong>.
      </p>
    </div>
    <div class="distribution-report__grid">
      <article>
        <span>Amostra</span>
        <strong>${fit.sampleSize}</strong>
        <small>observações válidas</small>
      </article>
      <article>
        <span>Média e desvio</span>
        <strong>${roundNumber(mean, 1)} · ${roundNumber(sd, 1)}</strong>
        <small>tendência central e dispersão</small>
      </article>
      <article>
        <span>Assimetria e curtose</span>
        <strong>${fit.skewness} · ${fit.kurtosis}</strong>
        <small>forma da amostra</small>
      </article>
      <article>
        <span>Faixa central</span>
        <strong>${formatRatio(summary.p25, metric.max)} a ${formatRatio(summary.p75, metric.max)}</strong>
        <small>intervalo P25-P75</small>
      </article>
    </div>
    <div class="distribution-report__fits">
      ${fit.candidates
        .map(
          (candidate) => `
            <div class="distribution-fit">
              <strong>${candidate.name}</strong>
              <span>KS ${candidate.statistic}</span>
              <small>${candidate.details}</small>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

function renderHighlightsForAthlete(athlete) {
  const baseline = buildAthleteLoadBaseline(athlete);
  const eligible = OlympicoAnalysis.getAnalysisEligibleAthletes([athlete], state.updatedAt).length > 0;
  const rawBaseline = OlympicoAnalysis.personalBaseline(athlete, "loadScore");
  const acwr = OlympicoAnalysis.calculateACWR_EWMA(athlete.entries, "loadScore");
  const acwrZone = OlympicoAnalysis.getACWRZone(acwr);
  const hooper = OlympicoAnalysis.computeHooperIndex(athlete.latest);

  const cards = [
    {
      label: "Desgaste percebido",
      value: eligible ? formatRatio(baseline.currentMovingAverage) : "Sem dado atual",
      note: "Média das 3 últimas respostas",
    },
    {
      label: "Recuperação",
      value: eligible ? formatRatio(athlete.latest.recoveryScore) : "Sem dado atual",
      note: "Escala 0 a 5 · Último check-in",
    },
    {
      label: "Índice Hooper",
      value: hooper ? `${hooper.total}/20 · Média ${hooper.average}` : "Base insuficiente",
      note: hooper
        ? `Fad ${hooper.fatigue} · Son ${hooper.sleep} · Dor ${hooper.muscle} · Est ${hooper.stress}`
        : "4 pilares do questionário",
    },
    {
      label: "ACWR (Exponencial)",
      value: acwr !== null ? `${acwr} · ${acwrZone.label}` : (athlete.entries?.length < 5 ? `Em construção (${athlete.entries?.length || 0}/5)` : "Sem base"),
      note: "Razão Aguda:Crônica (EWMA)",
    },
    {
      label: "Z-Score Desgaste",
      value: rawBaseline.zScore !== null ? `${rawBaseline.zScore > 0 ? "+" : ""}${rawBaseline.zScore} σ` : "Sem dispersão suficiente",
      note: "Desvios do histórico próprio",
    },
    {
      label: "Padrão pessoal",
      value: eligible && baseline.ownPercentile !== null ? baseline.ownBand : "Base em construção",
      note: `${baseline.baselineCount} janelas anteriores`,
    },
  ];
  elements.detailHighlights.innerHTML = cards
    .map(
      (card) =>
        `<article class="highlight"><p>${escapeHtml(card.label)}</p><strong>${escapeHtml(
          card.value
        )}</strong><span>${escapeHtml(card.note)}</span></article>`
    )
    .join("");
}

function renderHighlightsForTeam(teamName) {
  const athletes = getAthletesByTeam(teamName);
  const weekly = OlympicoAnalysis.getAnalysisEligibleAthletes(athletes, state.updatedAt, {
    days: OlympicoAnalysis.ANALYSIS_CONFIG.reportWeekDays,
  });
  const baseline = buildTeamLoadBaseline(teamName);

  const teamAcwrValues = athletes
    .map((a) => OlympicoAnalysis.calculateACWR_EWMA(a.entries, "loadScore"))
    .filter(Number.isFinite);
  const teamAcwr = teamAcwrValues.length ? roundNumber(average(teamAcwrValues)) : null;
  const teamAcwrZone = OlympicoAnalysis.getACWRZone(teamAcwr);

  const teamHooperValues = weekly
    .map((a) => OlympicoAnalysis.computeHooperIndex(a.latest)?.total)
    .filter(Number.isFinite);
  const avgHooper = teamHooperValues.length ? roundNumber(average(teamHooperValues)) : null;

  const cards = [
    {
      label: "Desgaste percebido",
      value: formatRatio(
        average(
          weekly.map((athlete) =>
            average(OlympicoAnalysis.recentEntries(athlete, state.updatedAt).map((entry) => entry.loadScore))
          )
        )
      ),
      note: "Média da semana · 7 dias",
    },
    {
      label: "Recuperação",
      value: formatRatio(
        average(
          weekly.map((athlete) =>
            average(OlympicoAnalysis.recentEntries(athlete, state.updatedAt).map((entry) => entry.recoveryScore))
          )
        )
      ),
      note: "Média da semana · 7 dias",
    },
    {
      label: "Índice Hooper Médio",
      value: avgHooper !== null ? `${avgHooper}/20` : "Sem dados",
      note: `${teamHooperValues.length} atletas avaliados na semana`,
    },
    {
      label: "ACWR Médio da Equipe",
      value: teamAcwr !== null ? `${teamAcwr} · ${teamAcwrZone.label}` : "Base reduzida",
      note: "Média da relação aguda:crônica",
    },
    {
      label: "Estresse",
      value: formatRatio(
        average(
          weekly.map((athlete) =>
            average(OlympicoAnalysis.recentEntries(athlete, state.updatedAt).map((entry) => entry.stressScore))
          )
        )
      ),
      note: "Média da semana · 7 dias",
    },
    {
      label: "Contexto histórico",
      value: baseline.teamHistoryPercentile === null ? "Base histórica insuficiente" : baseline.teamHistoryBand,
      note: `${baseline.baselineCount} janelas anteriores`,
    },
  ];
  elements.detailHighlights.innerHTML = cards
    .map(
      (card) =>
        `<article class="highlight"><p>${escapeHtml(card.label)}</p><strong>${escapeHtml(
          card.value
        )}</strong><span>${escapeHtml(card.note)}</span></article>`
    )
    .join("");
}

function getTrainingDatesForTeam(teamName) {
  const athletes = getAthletesByTeam(teamName);
  const dateMap = new Map();

  athletes.forEach((athlete) => {
    athlete.entries.forEach((entry) => {
      const dateLabel = formatEntryDate(entry);
      if (!dateMap.has(dateLabel)) {
        dateMap.set(dateLabel, new Set());
      }
      dateMap.get(dateLabel).add(athlete.name);
    });
  });

  return Array.from(dateMap.entries())
    .map(([dateLabel, responders]) => {
      const [ld = "01", lm = "01", ly = "2000"] = dateLabel.split("/");
      const dateObject = new Date(`${ly}-${lm}-${ld}T12:00:00`);
      const missing = athletes
        .map((athlete) => athlete.name)
        .filter((name) => !responders.has(name))
        .sort((left, right) => left.localeCompare(right, "pt-BR"));

      return {
        dateLabel,
        isoDate: `${ly}-${lm.padStart(2, "0")}-${ld.padStart(2, "0")}`,
        monthKey: `${ly}-${lm}`,
        monthLabel: new Intl.DateTimeFormat("pt-BR", {
          month: "long",
          year: "numeric",
        }).format(dateObject),
        shortDay: ld,
        responded: responders.size,
        total: athletes.length,
        missing,
        checked: isTrainingChecked(teamName, dateLabel),
      };
    })
    .sort((left, right) => {
      const [ld, lm, ly] = left.dateLabel.split("/");
      const [rd, rm, ry] = right.dateLabel.split("/");
      return Date.parse(`${ry}-${rm}-${rd}`) - Date.parse(`${ly}-${lm}-${ld}`);
    });
}

function buildTrainingStatus(day) {
  if (!day.checked) {
    return "off";
  }
  if (!day.missing.length) {
    return "full";
  }
  if (day.responded / Math.max(1, day.total) >= 0.7) {
    return "partial";
  }
  return "low";
}

function renderTrainingDetailLegacy(teamName, day) {
  if (!day || !day.checked) {
    elements.trainingDetail.classList.add("hidden");
    elements.trainingDetail.innerHTML = "";
    return;
  }

  elements.trainingDetail.classList.remove("hidden");
  elements.trainingDetail.innerHTML = `
    <div class="training-detail__head">
      <div>
        <p class="chart-card__eyebrow">Detalhe do treino</p>
        <h4>${day.dateLabel}</h4>
      </div>
      <span>${day.responded}/${day.total} responderam</span>
    </div>
    ${
      day.missing.length
        ? `
      <div class="training-detail__section">
        <span class="training-day__missing-label">Não responderam</span>
        <div class="training-day__chips">
          ${day.missing.map((name) => `<span class="training-chip">${name}</span>`).join("")}
        </div>
      </div>
    `
        : `
      <div class="training-ok">Todos responderam nesse treino.</div>
    `
    }
  `;
}

function renderTrainingDetail(teamName, day) {
  if (!day) {
    elements.trainingDetail.classList.add("hidden");
    elements.trainingDetail.innerHTML = "";
    return;
  }

  elements.trainingDetail.classList.remove("hidden");
  elements.trainingDetail.innerHTML = `
    <div class="training-detail__head">
      <div>
        <p class="chart-card__eyebrow">Detalhe do dia</p>
        <h4>${day.dateLabel}</h4>
      </div>
      <span>${day.responded}/${day.total} responderam</span>
    </div>
    <div class="training-ok">${day.checked ? "Treino marcado" : "Treino ainda não marcado"}</div>
    ${
      day.missing.length
        ? `
      <div class="training-detail__section">
        <span class="training-day__missing-label">Não responderam</span>
        <div class="training-day__chips">
          ${day.missing.map((name) => `<span class="training-chip">${name}</span>`).join("")}
        </div>
      </div>
    `
        : `
      <div class="training-ok">Todos responderam nesse dia.</div>
    `
    }
  `;
}

function buildTrainingCalendarEvents(teamName) {
  return getTrainingDatesForTeam(teamName).map((day) => {
    const status = buildTrainingStatus(day);
    const palette = {
      off: { backgroundColor: "#2a376d", borderColor: "#42529c", textColor: "#d9e2ff" },
      full: { backgroundColor: "#193f38", borderColor: "#2cb68a", textColor: "#ecfff7" },
      partial: { backgroundColor: "#54411d", borderColor: "#ffb24d", textColor: "#fff4df" },
      low: { backgroundColor: "#5d2330", borderColor: "#ff6d7f", textColor: "#fff0f2" },
    }[status];

    return {
      id: day.dateLabel,
      title: day.checked ? `${day.responded}/${day.total}` : `${day.responded} resp.`,
      start: day.isoDate,
      allDay: true,
      backgroundColor: palette.backgroundColor,
      borderColor: palette.borderColor,
      textColor: palette.textColor,
      extendedProps: { day },
    };
  });
}

function renderTrainingCalendarWorkspace(teamName) {
  if (!teamName || !elements.trainingCalendarView || !window.FullCalendar?.Calendar) {
    return;
  }

  const days = getTrainingDatesForTeam(teamName);
  const latestDay = days[0] || null;
  const initialDate = latestDay?.isoDate || new Date().toISOString().slice(0, 10);

  if (state.trainingCalendar) {
    state.trainingCalendar.destroy();
    state.trainingCalendar = null;
  }

  state.trainingCalendar = new FullCalendar.Calendar(elements.trainingCalendarView, {
    initialView: "dayGridMonth",
    initialDate,
    locale: "pt-br",
    height: "auto",
    headerToolbar: {
      left: "prev,next today",
      center: "title",
      right: "",
    },
    buttonText: {
      today: "Hoje",
    },
    events: buildTrainingCalendarEvents(teamName),
    eventClick(info) {
      state.selectedTrainingDate = info.event.id;
      const selectedDay = info.event.extendedProps.day;
      renderTrainingDetail(teamName, selectedDay);
    },
    eventContent(arg) {
      const day = arg.event.extendedProps.day;
      const wrapper = document.createElement("div");
      wrapper.className = "fc-training-event";
      wrapper.innerHTML = `
        <strong>${day.shortDay}</strong>
        <span>${arg.event.title}</span>
      `;
      return { domNodes: [wrapper] };
    },
  });

  state.trainingCalendar.render();

  const selectedDay = days.find((day) => day.dateLabel === state.selectedTrainingDate) || latestDay;

  if (!selectedDay) {
    elements.trainingDetail.classList.add("hidden");
    elements.trainingDetail.innerHTML = "";
    return;
  }

  renderTrainingDetail(teamName, selectedDay);

  const controls = document.createElement("div");
  controls.className = "training-detail__actions";
  controls.innerHTML = `
    <button class="training-detail__button" type="button">
      ${selectedDay.checked ? "Desmarcar treino" : "Marcar treino"}
    </button>
  `;
  controls.querySelector("button").addEventListener("click", () => {
    setTrainingChecked(teamName, selectedDay.dateLabel, !selectedDay.checked);
    renderStats();
    renderTrainingCalendarWorkspace(teamName);
  });
  elements.trainingDetail.append(controls);
}

function normalizeSearchValue(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

function getPhysioModalityLabel(modalityId) {
  return (
    state.physiotherapy.modalities.find((modality) => modality.id === modalityId)?.label ||
    modalityId ||
    "Sem modalidade"
  );
}

function getPhysioVetoLevel(value) {
  const key = normalizeSearchValue(value);
  if (!key || key === "NAO" || key === "SEM VETO") return "none";
  if (key.includes("PARCIAL")) return "partial";
  if (key.includes("COMPLETO") || key.includes("TOTAL") || key === "SIM" || key.includes("VETADO")) {
    return "full";
  }
  return "none";
}

function getFilteredPhysiotherapyItems() {
  const filters = state.physiotherapy.filters;
  const searchKey = normalizeSearchValue(filters.search);

  return state.physiotherapy.items.filter((item) => {
    if (filters.modality && item.modalityId !== filters.modality) return false;
    if (filters.team && item.teamName !== filters.team) return false;
    if (filters.severity && normalizeSearchValue(item.severity || item.semaphore) !== filters.severity) {
      return false;
    }
    if (!searchKey) return true;

    return normalizeSearchValue(
      [
        item.athleteName,
        item.teamName,
        item.injury,
        item.conduct,
        item.observations,
        item.phase,
      ].join(" ")
    ).includes(searchKey);
  });
}

function summarizePhysiotherapyItems(items) {
  return items.reduce(
    (summary, item) => {
      const section = normalizeSearchValue(item.section);
      const severity = normalizeSearchValue(item.severity || item.semaphore);
      const trainingVeto = getPhysioVetoLevel(item.trainingVeto);
      const pfVeto = getPhysioVetoLevel(item.pfVeto);
      if (section.includes("EM TRATAMENTO")) summary.inTreatment += 1;
      if (section.includes("ATENDIMENTO IMEDIATO")) summary.immediate += 1;
      if (severity === "VERMELHO") summary.red += 1;
      if (severity === "AMARELO") summary.yellow += 1;
      if (trainingVeto === "full" || pfVeto === "full") summary.fullVeto += 1;
      else if (trainingVeto === "partial" || pfVeto === "partial") summary.partialVeto += 1;
      return summary;
    },
    { inTreatment: 0, immediate: 0, red: 0, yellow: 0, fullVeto: 0, partialVeto: 0 }
  );
}

function populatePhysiotherapyFilters() {
  const selectedModality = state.physiotherapy.filters.modality;
  elements.physiotherapyModality.innerHTML = [
    '<option value="">Todas</option>',
    ...state.physiotherapy.modalities.map(
      (modality) =>
        `<option value="${escapeHtml(modality.id)}">${escapeHtml(modality.label)}</option>`
    ),
  ].join("");
  elements.physiotherapyModality.value = selectedModality;

  const teams = Array.from(
    new Set(
      state.physiotherapy.items
        .filter((item) => !selectedModality || item.modalityId === selectedModality)
        .map((item) => item.teamName)
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right, "pt-BR"));

  if (state.physiotherapy.filters.team && !teams.includes(state.physiotherapy.filters.team)) {
    state.physiotherapy.filters.team = "";
  }
  elements.physiotherapyTeam.innerHTML = [
    '<option value="">Todas</option>',
    ...teams.map((team) => `<option value="${escapeHtml(team)}">${escapeHtml(team)}</option>`),
  ].join("");
  elements.physiotherapyTeam.value = state.physiotherapy.filters.team;
}

function renderPhysiotherapyStats(items) {
  const summary = summarizePhysiotherapyItems(items);
  const cards = [
    { label: "Em tratamento", value: summary.inTreatment, note: "Casos ativos", tone: "blue" },
    { label: "Atendimentos", value: summary.immediate, note: "Imediatos da semana", tone: "purple" },
    { label: "Prioridade", value: summary.red, note: "Semáforo vermelho", tone: "red" },
    { label: "Atenção", value: summary.yellow, note: "Semáforo amarelo", tone: "yellow" },
    { label: "Veto completo", value: summary.fullVeto, note: "Treino ou PF", tone: "red" },
    { label: "Veto parcial", value: summary.partialVeto, note: "Treino ou PF", tone: "yellow" },
  ];

  elements.physiotherapyStats.innerHTML = cards
    .map(
      (card) => `
        <article class="physio-stat physio-stat--${card.tone}">
          <p>${card.label}</p>
          <strong>${card.value}</strong>
          <span>${card.note}</span>
        </article>
      `
    )
    .join("");
}

function renderPhysiotherapyCard(item) {
  const severity = normalizeSearchValue(item.severity || item.semaphore) || "NEUTRO";
  const severityTone = severity === "VERMELHO" ? "red" : severity === "AMARELO" ? "yellow" : severity === "VERDE" ? "green" : "neutral";
  const detailItems = [
    ["Fase", item.phase],
    ["Dor", item.painScale ? `${item.painScale}/10` : ""],
    ["Veto treino", item.trainingVeto],
    ["Veto PF", item.pfVeto],
  ].filter(([, value]) => value);

  return `
    <article class="physio-card physio-card--${severityTone}">
      <header class="physio-card__head">
        <div>
          <span class="physio-card__context">${escapeHtml(getPhysioModalityLabel(item.modalityId))} · ${escapeHtml(item.teamName)}</span>
          <h4>${escapeHtml(item.athleteName)}</h4>
        </div>
        <div class="physio-card__badges">
          <span class="physio-badge physio-badge--section">${escapeHtml(item.section || "Registro")}</span>
          <span class="physio-badge physio-badge--${severityTone}">${escapeHtml(severity === "NEUTRO" ? "Sem semáforo" : severity)}</span>
        </div>
      </header>
      <div class="physio-card__injury">
        <span>Lesão ou demanda</span>
        <strong>${escapeHtml(item.injury || item.demand || "Não informada")}</strong>
      </div>
      ${
        detailItems.length
          ? `<dl class="physio-card__details">${detailItems
              .map(
                ([label, value]) =>
                  `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`
              )
              .join("")}</dl>`
          : ""
      }
      ${item.conduct ? `<p class="physio-card__conduct"><b>Conduta:</b> ${escapeHtml(item.conduct)}</p>` : ""}
      ${item.observations ? `<p class="physio-card__observations"><b>Observações:</b> ${escapeHtml(item.observations)}</p>` : ""}
    </article>
  `;
}

function renderPhysiotherapy() {
  const physio = state.physiotherapy;
  elements.physiotherapyRefresh.disabled = physio.loading;
  elements.physiotherapyRefresh.textContent = physio.loading ? "Atualizando..." : "Atualizar fisioterapia";
  elements.physiotherapyUpdatedAt.textContent = physio.updatedAtLabel || "Ainda não consultado";

  if (physio.loading && !physio.loaded) {
    elements.physiotherapyState.textContent = "Carregando registros da fisioterapia...";
    elements.physiotherapyState.className = "physio-state";
    elements.physiotherapyList.innerHTML = "";
    elements.physiotherapyStats.innerHTML = "";
    elements.physiotherapyResultsCount.textContent = "Consultando as modalidades...";
    return;
  }

  if (physio.error) {
    elements.physiotherapyState.textContent = physio.error;
    elements.physiotherapyState.className = "physio-state physio-state--error";
  } else {
    elements.physiotherapyState.className = "physio-state hidden";
    elements.physiotherapyState.textContent = "";
  }

  const items = getFilteredPhysiotherapyItems();
  renderPhysiotherapyStats(items);
  elements.physiotherapyResultsCount.textContent = `${items.length} registro${items.length === 1 ? "" : "s"} exibido${items.length === 1 ? "" : "s"}`;
  elements.physiotherapyList.innerHTML = items.map(renderPhysiotherapyCard).join("");

  if (!items.length && !physio.error) {
    elements.physiotherapyState.textContent = "Nenhum registro encontrado com os filtros atuais.";
    elements.physiotherapyState.className = "physio-state";
  }

  if (typeof renderRTPPanel === "function") {
    renderRTPPanel(items, state.athletes);
  }
}

async function loadPhysiotherapy(force = false) {
  if (state.physiotherapy.loading) {
    return;
  }
  if (state.physiotherapy.loaded && !force) {
    renderPhysiotherapy();
    return;
  }

  state.physiotherapy.loading = true;
  state.physiotherapy.error = "";
  renderPhysiotherapy();

  try {
    const response = await fetch(DEPLOYMENT.physiotherapyUrl, { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.details || payload.message || "Erro ao carregar a fisioterapia.");
    }

    state.physiotherapy.items = payload.items || [];
    state.physiotherapy.modalities = payload.modalities || [];
    state.physiotherapy.updatedAtLabel = payload.updatedAtLabel || "Consulta concluída";
    state.physiotherapy.loaded = true;
    populatePhysiotherapyFilters();
  } catch (error) {
    state.physiotherapy.error = error.message;
  } finally {
    state.physiotherapy.loading = false;
    renderPhysiotherapy();
  }
}

function getAttendanceModalityLabel(modalityId) {
  return state.attendance.modalities.find((modality) => modality.id === modalityId)?.label || modalityId;
}

function populateAttendanceFilters() {
  const attendance = state.attendance;
  elements.attendanceModality.innerHTML = [
    '<option value="">Todas</option>',
    ...attendance.modalities.map(
      (modality) => `<option value="${escapeHtml(modality.id)}">${escapeHtml(modality.label)}</option>`
    ),
  ].join("");
  elements.attendanceModality.value = attendance.filters.modality;

  const teams = [...new Set(
    attendance.items
      .filter((item) => !attendance.filters.modality || item.modalityId === attendance.filters.modality)
      .map((item) => item.teamName)
  )].sort((left, right) => left.localeCompare(right, "pt-BR"));
  if (attendance.filters.team && !teams.includes(attendance.filters.team)) attendance.filters.team = "";
  elements.attendanceTeam.innerHTML = [
    '<option value="">Todas</option>',
    ...teams.map((team) => `<option value="${escapeHtml(team)}">${escapeHtml(team)}</option>`),
  ].join("");
  elements.attendanceTeam.value = attendance.filters.team;
}

function getFilteredAttendanceItems() {
  const { filters } = state.attendance;
  const search = normalizeSearchValue(filters.search);
  return state.attendance.items.filter((item) => {
    if (filters.modality && item.modalityId !== filters.modality) return false;
    if (filters.team && item.teamName !== filters.team) return false;
    if (filters.match === "matched" && !["approved", "exact", "alias"].includes(item.matchStatus)) return false;
    if (filters.match === "review" && ["approved", "exact", "alias"].includes(item.matchStatus)) return false;
    return !search || normalizeSearchValue(
      `${item.attendanceName} ${item.primaryAthleteName} ${item.teamName}`
    ).includes(search);
  });
}

function formatAttendancePercentage(value) {
  return Number.isFinite(value) ? `${String(value).replace(".", ",")}%` : "Sem sessão";
}

function renderAttendance() {
  const attendance = state.attendance;
  elements.attendanceRefresh.disabled = attendance.loading;
  elements.attendanceRefresh.textContent = attendance.loading ? "Atualizando..." : "Atualizar presenças";
  elements.attendanceUpdatedAt.textContent = attendance.updatedAt || "Sem sessão disponível";

  if (attendance.loading && !attendance.loaded) {
    elements.attendanceState.textContent = "Carregando chamadas da preparação física...";
    elements.attendanceState.className = "physio-state";
    elements.attendanceList.innerHTML = "";
    return;
  }

  const items = getFilteredAttendanceItems();
  const matched = items.filter((item) => ["approved", "exact", "alias"].includes(item.matchStatus)).length;
  const weeklyPresent = items.reduce((total, item) => total + (item.weeklyPresent || 0), 0);
  const weeklyPossible = items.reduce((total, item) => total + (item.weeklySessions || 0), 0);
  const cards = [
    { label: "Atletas na chamada", value: items.length, note: "Com os filtros atuais", tone: "blue" },
    { label: "Vinculados", value: matched, note: "Identidade segura", tone: "green" },
    { label: "Revisão", value: items.length - matched, note: "Nomes sem vínculo seguro", tone: "yellow" },
    {
      label: "Presença semanal",
      value: weeklyPossible ? formatAttendancePercentage(Math.round((weeklyPresent / weeklyPossible) * 1000) / 10) : "Sem base",
      note: "Ultimos 7 dias",
      tone: "purple",
    },
  ];
  elements.attendanceStats.innerHTML = cards.map((card) => `
    <article class="physio-stat physio-stat--${card.tone}">
      <p>${card.label}</p><strong>${card.value}</strong><span>${card.note}</span>
    </article>
  `).join("");
  elements.attendanceResultsCount.textContent = `${items.length} atleta${items.length === 1 ? "" : "s"} exibido${items.length === 1 ? "" : "s"}`;
  elements.attendanceList.innerHTML = items.map((item) => {
    const matchedItem = ["approved", "exact", "alias"].includes(item.matchStatus);
    const matchLabel = item.matchStatus === "approved"
      ? "Unificado"
      : item.matchStatus === "exact"
        ? "Exato"
        : item.matchStatus === "alias"
          ? "Nome abreviado"
          : item.matchStatus === "suggested"
            ? "Sugestão"
            : "Sem cadastro";
    return `
      <tr>
        <td class="attendance-table__athlete">
          <strong>${escapeHtml(item.primaryAthleteName || item.attendanceName)}</strong>
          ${item.primaryAthleteName && item.primaryAthleteName !== item.attendanceName ? `<span>Na chamada: ${escapeHtml(item.attendanceName)}</span>` : ""}
        </td>
        <td>${escapeHtml(item.teamName)}</td>
        <td><strong>${escapeHtml(formatAttendancePercentage(item.weeklyPercentage))}</strong></td>
        <td>${item.weeklyPresent || 0}/${item.weeklySessions || 0}</td>
        <td><span class="attendance-match ${matchedItem ? "" : "attendance-match--review"}">${escapeHtml(matchLabel)}</span></td>
      </tr>
    `;
  }).join("");

  if (attendance.error) {
    elements.attendanceState.textContent = attendance.error;
    elements.attendanceState.className = "physio-state physio-state--error";
  } else if (attendance.failedTeams) {
    elements.attendanceState.textContent = `${attendance.failedTeams} categoria(s) não puderam ser lidas. Verifique o acesso das planilhas.`;
    elements.attendanceState.className = "physio-state physio-state--error";
  } else if (!items.length) {
    elements.attendanceState.textContent = "Nenhum registro encontrado com os filtros atuais.";
    elements.attendanceState.className = "physio-state";
  } else {
    elements.attendanceState.className = "physio-state hidden";
  }

  if (typeof renderGapReport === "function") {
    renderGapReport(state.athletes, state.attendance);
  }
}

async function loadAttendance(force = false) {
  if (state.attendance.loading || (state.attendance.loaded && !force)) {
    renderAttendance();
    return;
  }
  state.attendance.loading = true;
  state.attendance.error = "";
  renderAttendance();
  try {
    const response = await fetch(DEPLOYMENT.attendanceUrl, { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.details || payload.message || "Erro ao carregar presenças.");
    state.attendance.items = payload.items || [];
    state.attendance.modalities = payload.modalities || [];
    state.attendance.teams = payload.teams || [];
    state.attendance.summary = payload.summary || {};
    state.attendance.sourceStatus = payload.sourceStatus || "unavailable";
    state.attendance.failedTeams = payload.failedTeams || 0;
    state.attendance.updatedAt = payload.updatedAt
      ? new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${payload.updatedAt}T12:00:00Z`))
      : "";
    state.attendance.loaded = true;
    populateAttendanceFilters();
  } catch (error) {
    state.attendance.error = error.message;
  } finally {
    state.attendance.loading = false;
    renderAttendance();
  }
}

function populateRiskFilters() {
  if (!elements.riskModalityFilter || !elements.riskCategoryFilter) return;

  const currentModality = state.risk.filters.modality;
  const currentCategory = state.risk.filters.category;

  const modalities = Array.from(new Set(state.athletes.map((a) => a.modalityId).filter(Boolean))).sort();
  const modalityOptions = ['<option value="">Todas</option>']
    .concat(modalities.map((m) => `<option value="${escapeHtml(m)}" ${m === currentModality ? "selected" : ""}>${escapeHtml(m.toUpperCase())}</option>`))
    .join("");
  elements.riskModalityFilter.innerHTML = modalityOptions;

  const categories = Array.from(new Set(state.athletes.map((a) => a.category).filter(Boolean))).sort();
  const categoryOptions = ['<option value="">Todas as equipes</option>']
    .concat(categories.map((c) => `<option value="${escapeHtml(c)}" ${c === currentCategory ? "selected" : ""}>${escapeHtml(c)}</option>`))
    .join("");
  elements.riskCategoryFilter.innerHTML = categoryOptions;
}

function renderRiskStats(allAssessments) {
  if (!elements.riskStats) return;
  const highItems = allAssessments.filter((item) => item.level === "high");
  const modItems = allAssessments.filter((item) => item.level === "moderate");

  const highWithZ = highItems.filter((item) => Number.isFinite(item.metrics.zScore));
  const avgZ = highWithZ.length
    ? roundNumber(highWithZ.reduce((acc, item) => acc + item.metrics.zScore, 0) / highWithZ.length, 2)
    : 0;

  const triggerCounts = {};
  highItems.forEach((item) => {
    (item.triggers || []).forEach((t) => {
      triggerCounts[t.domain] = (triggerCounts[t.domain] || 0) + 1;
    });
  });
  let topDomain = "Carga";
  let maxCount = 0;
  Object.entries(triggerCounts).forEach(([domain, count]) => {
    if (count > maxCount) {
      maxCount = count;
      topDomain = domain;
    }
  });

  elements.riskStats.innerHTML = `
    <article class="physio-stat" style="border-left: 4px solid #ff5b6b;">
      <span>🔴 Alta Probabilidade</span>
      <strong style="color: #ffbac2;">${highItems.length} ${highItems.length === 1 ? "atleta" : "atletas"}</strong>
      <p>Pico agudo de carga Z ≥ +1.89σ ou Hooper crítico</p>
    </article>
    <article class="physio-stat" style="border-left: 4px solid #ffbf55;">
      <span>🟡 Atenção Moderada</span>
      <strong style="color: #ffe2aa;">${modItems.length} ${modItems.length === 1 ? "atleta" : "atletas"}</strong>
      <p>Fadiga, estresse ou carga em ascensão</p>
    </article>
    <article class="physio-stat">
      <span>📈 Z-Score Médio (Alta)</span>
      <strong style="color: var(--white);">${avgZ > 0 ? "+" + avgZ : avgZ}σ</strong>
      <p>Desvio acima da média individual habitual</p>
    </article>
    <article class="physio-stat">
      <span>⚡ Gatilho Frequente</span>
      <strong style="color: #a7f4cf;">${escapeHtml(topDomain)} (${maxCount} ocorrências)</strong>
      <p>Variável que mais disparou o alerta agudo</p>
    </article>
  `;
}

function renderRiskCards(items) {
  if (!elements.riskCardsGrid) return;
  elements.riskCardsGrid.innerHTML = "";

  if (!items.length) {
    elements.riskCardsGrid.classList.add("hidden");
    elements.riskEmptyState.classList.remove("hidden");
    return;
  }

  elements.riskCardsGrid.classList.remove("hidden");
  elements.riskEmptyState.classList.add("hidden");

  const cardsHtml = items.map((item) => {
    const ath = item.athlete;
    const isHigh = item.level === "high";
    const isMod = item.level === "moderate";
    const probClass = isHigh
      ? "risk-card__probability--high"
      : isMod
      ? "risk-card__probability--moderate"
      : "risk-card__probability--low";
    const cardClass = isHigh
      ? "risk-card--high"
      : isMod
      ? "risk-card--moderate"
      : "risk-card--low";
    const probBadge = isHigh
      ? `🔴 Alta Probabilidade · ${item.probabilityPercent}%`
      : isMod
      ? `🟡 Atenção Moderada · ${item.probabilityPercent}%`
      : `🟢 Estável · ${item.probabilityPercent}%`;

    const triggersHtml = (item.triggers || [])
      .map((t) => {
        const pClass = t.severity === "high" ? "risk-pill--high" : "risk-pill--medium";
        return `<span class="risk-pill ${pClass}"><strong>${escapeHtml(t.domain)}:</strong> ${escapeHtml(t.label)}</span>`;
      })
      .join("");

    const dateLabel = item.latestEntry?.timestampIso
      ? new Date(item.latestEntry.timestampIso).toLocaleDateString("pt-BR")
      : "Data n/d";

    const zFormatted = Number.isFinite(item.metrics.zScore)
      ? (item.metrics.zScore > 0 ? "+" : "") + item.metrics.zScore + "σ"
      : "-";

    return `
      <article class="risk-card ${cardClass}" data-athlete-id="${escapeHtml(ath.id || ath.name)}">
        <div class="risk-card__head">
          <div class="risk-card__identity">
            <span class="risk-card__category">${escapeHtml(ath.category)}</span>
            <h4 class="risk-card__name">${escapeHtml(ath.name)}</h4>
            <span class="risk-card__time">Último check-in: ${escapeHtml(dateLabel)}</span>
          </div>
          <div class="risk-card__probability ${probClass}">
            <span>${probBadge}</span>
            <span style="font-size: 0.68rem; font-weight: 500; text-transform: none; opacity: 0.85;">Score: ${item.score} pts</span>
          </div>
        </div>

        <div class="risk-card__triggers">
          ${triggersHtml || '<span class="risk-pill">Sem gatilhos agudos ativos</span>'}
        </div>

        <div class="risk-card__metrics-grid">
          <div class="risk-metric-cell">
            <span>Carga da Sessão</span>
            <strong>${item.metrics.loadCurrent ?? "-"} <small style="color: #ffbac2;">(${zFormatted})</small></strong>
          </div>
          <div class="risk-metric-cell">
            <span>Índice Hooper</span>
            <strong>${item.metrics.hooper ? item.metrics.hooper + "/20" : "-"}</strong>
          </div>
          <div class="risk-metric-cell">
            <span>Dor Muscular (DOMS)</span>
            <strong>${item.metrics.doms ? item.metrics.doms + "/5" : "-"}</strong>
          </div>
          <div class="risk-metric-cell">
            <span>Fadiga / Estresse</span>
            <strong>F: ${item.metrics.fatigue ?? "-"} · E: ${item.metrics.stress ?? "-"}</strong>
          </div>
        </div>

        <div class="risk-card__footer">
          <span style="font-size: 0.74rem; color: var(--muted);">
            ${Number.isFinite(item.metrics.pain) && item.metrics.pain > 0 ? `⚠️ Queixa de dor informada: EVA ${item.metrics.pain}/10` : "Sem relato de dor espontânea"}
          </span>
          <button class="risk-card__btn" type="button" data-action="open-athlete" data-athlete-id="${escapeHtml(ath.id || ath.name)}">
            Ver Perfil Completo ➔
          </button>
        </div>
      </article>
    `;
  }).join("");

  elements.riskCardsGrid.innerHTML = cardsHtml;

  elements.riskCardsGrid.querySelectorAll('[data-action="open-athlete"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const athleteId = btn.getAttribute("data-athlete-id");
      if (athleteId) {
        selectAthlete(athleteId);
      }
    });
  });
}

function renderRiskWorkspace() {
  if (!elements.riskWorkspace) return;
  populateRiskFilters();

  if (elements.riskUpdatedAt) {
    elements.riskUpdatedAt.textContent = state.updatedAt
      ? new Date(state.updatedAt).toLocaleString("pt-BR")
      : "Aguardando dados";
  }

  const allAssessments = OlympicoAnalysis.buildRiskAssessmentList(state.athletes, state.updatedAt);
  renderRiskStats(allAssessments);

  const search = (state.risk.filters.search || "").toLowerCase().trim();
  const modality = state.risk.filters.modality;
  const category = state.risk.filters.category;
  const level = state.risk.filters.level;

  let filtered = allAssessments;

  if (level !== "all") {
    filtered = filtered.filter((item) => item.level === level);
  }
  if (modality) {
    filtered = filtered.filter((item) => item.athlete.modalityId === modality);
  }
  if (category) {
    filtered = filtered.filter((item) => item.athlete.category === category);
  }
  if (search) {
    filtered = filtered.filter((item) =>
      item.athlete.name.toLowerCase().includes(search) ||
      item.athlete.category.toLowerCase().includes(search)
    );
  }

  if (elements.riskResultsCount) {
    const levelLabel = level === "high" ? "com Alta Probabilidade" : level === "moderate" ? "em Atenção Moderada" : "no total";
    elements.riskResultsCount.textContent = `Exibindo ${filtered.length} ${filtered.length === 1 ? "atleta" : "atletas"} ${levelLabel}`;
  }

  renderRiskCards(filtered);
}

function renderRiskBanner() {
  if (!elements.riskBanner) return;
  const allAssessments = OlympicoAnalysis.buildRiskAssessmentList(state.athletes, state.updatedAt);
  const highRisk = allAssessments.filter((item) => item.level === "high");

  if (!highRisk.length) {
    elements.riskBanner.classList.add("hidden");
    return;
  }

  elements.riskBannerTitle.textContent = `Radar de Risco: ${highRisk.length} ${highRisk.length === 1 ? "atleta" : "atletas"} com Alta Probabilidade de Sobrecarga`;
  elements.riskBannerDesc.textContent = `Detectados picos agudos de carga (Z-Score individual elevado) e estresse neuromuscular. Clique para ver a análise completa.`;
  elements.riskBanner.classList.remove("hidden");
}

function renderActiveWorkspace() {
  const isCalendar = state.activeSection === "calendar";
  const isPhysiotherapy = state.activeSection === "physiotherapy";
  const isAttendance = state.activeSection === "attendance";
  const isScience = state.activeSection === "science";
  const isRisk = state.activeSection === "risk";
  const isPainMap = state.activeSection === "painmap";
  const isSnapshots = state.activeSection === "snapshots";

  elements.panelWorkspace.classList.toggle("hidden", isCalendar || isPhysiotherapy || isAttendance || isScience || isRisk || isPainMap || isSnapshots);
  elements.calendarWorkspace.classList.toggle("hidden", !isCalendar);
  elements.physiotherapyWorkspace.classList.toggle("hidden", !isPhysiotherapy);
  elements.attendanceWorkspace.classList.toggle("hidden", !isAttendance);
  if (elements.scienceWorkspace) {
    elements.scienceWorkspace.classList.toggle("hidden", !isScience);
  }
  if (elements.riskWorkspace) {
    elements.riskWorkspace.classList.toggle("hidden", !isRisk);
  }
  if (elements.painmapWorkspace) {
    elements.painmapWorkspace.classList.toggle("hidden", !isPainMap);
  }
  if (elements.snapshotsWorkspace) {
    elements.snapshotsWorkspace.classList.toggle("hidden", !isSnapshots);
  }

  const hideChrome = isPhysiotherapy || isAttendance || isScience || isRisk || isPainMap || isSnapshots;
  elements.stats.classList.toggle("hidden", hideChrome);
  elements.topbarActions.classList.toggle("hidden", hideChrome);

  if (isRisk) {
    elements.topbarEyebrow.textContent = "Prevenção & Salvaguarda";
    elements.topbarTitle.textContent = "Radar de Sobrecarga & Risco";
    renderRiskWorkspace();
  } else if (isScience) {
    elements.topbarEyebrow.textContent = "Ciência do Esporte";
    elements.topbarTitle.textContent = "Fundamentação & Diretrizes Práticas";
  } else if (isPainMap) {
    elements.topbarEyebrow.textContent = "Epidemiologia";
    elements.topbarTitle.textContent = "Mapa de Dores Anatômicas";
    if (typeof renderPainMap === "function") {
      renderPainMap(state.athletes);
    }
  } else if (isSnapshots) {
    elements.topbarEyebrow.textContent = "Acompanhamento Longitudinal";
    elements.topbarTitle.textContent = "Histórico Semanal";
    if (typeof loadSnapshots === "function") {
      loadSnapshots();
    }
  } else if (isPhysiotherapy) {
    elements.topbarEyebrow.textContent = "Núcleo de saúde";
    elements.topbarTitle.textContent = "Fisioterapia";
  } else if (isAttendance) {
    elements.topbarEyebrow.textContent = "Núcleo de performance";
    elements.topbarTitle.textContent = "Preparação física";
  } else {
    elements.topbarEyebrow.textContent = "Centro de análise";
    elements.topbarTitle.textContent = "Atletas e equipes";
  }

  if (isCalendar) {
    elements.calendarTeamSelect.value = getActiveTeam();
    renderTrainingCalendarWorkspace(getActiveTeam());
  } else if (state.trainingCalendar) {
    state.trainingCalendar.destroy();
    state.trainingCalendar = null;
  }

  if (isPhysiotherapy) {
    loadPhysiotherapy();
  }
  if (isAttendance) {
    loadAttendance();
  }
}

function renderTrainingPanel(teamName) {
  elements.trainingPanel.classList.add("hidden");
  elements.trainingList.innerHTML = "";
  if (!teamName || state.activeSection !== "calendar") {
    elements.trainingPanel.classList.add("hidden");
    elements.trainingList.innerHTML = "";
    return;
  }

  const days = getTrainingDatesForTeam(teamName);

  if (!days.length) {
    elements.trainingList.innerHTML = '<div class="training-empty">Sem datas disponíveis.</div>';
    elements.trainingDetail.innerHTML = "";
    elements.trainingDetail.classList.add("hidden");
    return;
  }

  if (
    state.selectedTrainingDate &&
    !days.some((day) => day.dateLabel === state.selectedTrainingDate)
  ) {
    state.selectedTrainingDate = null;
  }

  const months = new Map();
  days.forEach((day) => {
    if (!months.has(day.monthKey)) {
      months.set(day.monthKey, {
        label: day.monthLabel,
        days: [],
      });
    }
    months.get(day.monthKey).days.push(day);
  });

  elements.trainingList.innerHTML = Array.from(months.values())
    .map(
      (month) => `
        <section class="training-month">
          <div class="training-month__label">${month.label}</div>
          <div class="training-month__grid">
            ${month.days
              .map(
                (day) => `
                  <article
                    class="training-day training-day--${buildTrainingStatus(day)} ${
                      state.selectedTrainingDate === day.dateLabel ? "training-day--selected" : ""
                    }"
                    data-day-card="${day.dateLabel}"
                    title="${day.dateLabel} · ${day.responded}/${day.total} responderam${
                      day.checked ? ` · ${day.missing.length} faltando` : " · sem treino marcado"
                    }"
                  >
                    <label class="training-day__toggle">
                      <input
                        class="training-day__checkbox"
                        type="checkbox"
                        data-training-date="${day.dateLabel}"
                        ${day.checked ? "checked" : ""}
                      />
                      <span>T</span>
                    </label>
                    <strong>${day.shortDay}</strong>
                    <span>${day.responded}/${day.total}</span>
                  </article>
                `
              )
              .join("")}
          </div>
        </section>
      `
    )
    .join("");

  elements.trainingList.querySelectorAll("[data-training-date]").forEach((input) => {
    input.addEventListener("change", (event) => {
      setTrainingChecked(teamName, event.target.dataset.trainingDate, event.target.checked);
      renderStats();
      renderTrainingPanel(teamName);
    });
  });

  elements.trainingList.querySelectorAll("[data-day-card]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest("[data-training-date]")) {
        return;
      }
      const dateLabel = card.dataset.dayCard;
      state.selectedTrainingDate =
        state.selectedTrainingDate === dateLabel ? null : dateLabel;
      renderTrainingPanel(teamName);
    });
  });

  const selectedDay =
    days.find((day) => day.dateLabel === state.selectedTrainingDate) || null;
  renderTrainingDetail(teamName, selectedDay);
}

function renderPanel() {
  const athlete = getSelectedAthlete();
  const teamName = getActiveTeam();

  if (!athlete && !teamName) {
    elements.detail.classList.add("detail--empty");
    elements.detailPlaceholder.classList.remove("hidden");
    elements.detailContent.classList.add("hidden");
    destroyCharts();
    return;
  }

  elements.detail.classList.remove("detail--empty");
  elements.detailPlaceholder.classList.add("hidden");
  elements.detailContent.classList.remove("hidden");
  setModeButtonState();

  if (state.viewMode === "athlete" && athlete) {
    elements.detailCategory.textContent = athlete.category;
    elements.detailName.textContent = athlete.name;
    elements.detailSubtitle.textContent = `${athlete.totalEntries} check-ins registrados · ${athlete.modalityLabel}`;
    elements.timelineTitle.textContent = "Respostas do atleta ao longo do tempo";
    elements.profileTitle.textContent = "Assinatura média do atleta versus equipe";
    elements.distributionTitle.textContent = "Percentis do atleta por variável";
    elements.sampleTitle.textContent = "Distribuição das respostas do atleta";
    renderHighlightsForAthlete(athlete, athlete.category);
    renderTrainingPanel(athlete.category);
    destroyCharts();
    createTimelineChartForAthlete(athlete);
    createProfileChartForAthlete(athlete, athlete.category);
    createDistributionChartForAthlete(athlete, athlete.category);
    createSampleChart(
      filterEntriesByPeriod(athlete.entries, state.controls.sample.period).map((entry) =>
        getMetricValue(entry, state.controls.sample.metric)
      ),
      state.controls.sample.metric
    );
    renderDistributionReport(
      filterEntriesByPeriod(athlete.entries, state.controls.sample.period).map((entry) =>
        getMetricValue(entry, state.controls.sample.metric)
      ),
      state.controls.sample.metric,
      athlete.name
    );
    if (typeof renderMicrocyclePanel === "function") {
      renderMicrocyclePanel(athlete, state.updatedAt, athlete.category);
    }
    return;
  }

  elements.detailCategory.textContent = "Visão de equipe";
  elements.detailName.textContent = teamName;
  elements.detailSubtitle.textContent = `${getAthletesByTeam(teamName).length} atletas monitorados`;
  elements.timelineTitle.textContent = "Evolução média da equipe no tempo";
  elements.profileTitle.textContent = "Padrão médio da equipe versus base";
  elements.distributionTitle.textContent = "Percentis da equipe e dispersão interna";
  elements.sampleTitle.textContent = "Distribuição dos atletas da equipe";
  renderHighlightsForTeam(teamName);
  renderTrainingPanel(teamName);
  destroyCharts();
  createTimelineChartForTeam(teamName);
  createProfileChartForTeam(teamName);
  createDistributionChartForTeam(teamName);
  const sampleValues = getTeamDistribution(
    teamName,
    state.controls.sample.metric,
    state.controls.sample.period
  );
  createSampleChart(sampleValues, state.controls.sample.metric);
  renderDistributionReport(sampleValues, state.controls.sample.metric, teamName);
  if (typeof renderMicrocyclePanel === "function") {
    renderMicrocyclePanel(getAthletesByTeam(teamName), state.updatedAt, teamName);
  }
}

function selectAthlete(athleteId) {
  state.selectedAthleteId = athleteId;
  const athlete = getSelectedAthlete();
  if (athlete) {
    state.selectedTeam = athlete.category;
    elements.teamSelect.value = athlete.category;
  }
  state.activeSection = "panel";
  state.viewMode = "athlete";
  renderStats();
  renderAthletes();
  renderPanel();
  setSidebarActive("athletes");
  renderActiveWorkspace();
  elements.detail.scrollIntoView({ behavior: "smooth", block: "start" });
}

function setSidebarActive(target) {
  const mapping = {
    panel: elements.navPanelButton,
    athletes: elements.navAthletesButton,
    teams: elements.navTeamsButton,
    calendar: elements.navCalendarButton,
    physiotherapy: elements.navPhysiotherapyButton,
    attendance: elements.navAttendanceButton,
    risk: elements.navRiskButton,
    science: elements.navScienceButton,
    painmap: elements.navPainmapButton,
    snapshots: elements.navSnapshotsButton,
  };

  Object.entries(mapping).forEach(([key, button]) => {
    if (!button) {
      return;
    }
    button.classList.toggle("sidebar__link--active", key === target);
    if (key === target) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

function renderAthletes() {
  const filteredAthletes = filterAthletes();
  elements.athletesGrid.innerHTML = "";
  elements.resultsCount.textContent = `${filteredAthletes.length} atleta${
    filteredAthletes.length === 1 ? "" : "s"
  } exibido${filteredAthletes.length === 1 ? "" : "s"}`;

  if (!filteredAthletes.length) {
    elements.emptyState.classList.remove("hidden");
    return;
  }

  elements.emptyState.classList.add("hidden");

  const fragment = document.createDocumentFragment();
  filteredAthletes.forEach((athlete) => {
    const card = elements.template.content.firstElementChild.cloneNode(true);
    const summary = computeCardSummary(athlete);

    if (athlete.id === state.selectedAthleteId && state.viewMode === "athlete") {
      card.classList.add("card--selected");
    }

    card.classList.toggle("card--inactive", athlete.activityStatus === "inactive");
    card.classList.toggle("card--unverified", athlete.activityStatus === "unverified");
    const activityLabel = athlete.activityStatus === "inactive"
      ? " · INATIVO"
      : athlete.activityStatus === "unverified"
        ? " · A CONFIRMAR"
        : "";
    card.querySelector(".card__category").textContent = `${athlete.category}${activityLabel}`;
    card.querySelector(".card__name").textContent = athlete.name;
    card.querySelector(".card__team-percentile").textContent = Number.isFinite(summary.teamPercentile) ? `Contexto da equipe: ${formatPercentile(summary.teamPercentile)}` : "Contexto da equipe: amostra reduzida";
    card.querySelector(".card__checkin").textContent = athlete.lastCheckIn || "Sem data";
    card.querySelector(".card__entries").textContent = `${athlete.totalEntries} respostas`;
    card.querySelector(".card__summary").textContent = summary.text;

    const badgesContainer = card.querySelector(".card__badges");
    if (badgesContainer) {
      badgesContainer.innerHTML = "";
      const acwr = OlympicoAnalysis.calculateACWR_EWMA(athlete.entries, "loadScore");
      if (acwr !== null) {
        const zone = OlympicoAnalysis.getACWRZone(acwr);
        const pill = document.createElement("span");
        pill.className = `metric-pill metric-pill--${zone.zone}`;
        pill.title = `Razão Aguda:Crônica Exponencial (EWMA): ${zone.label}`;
        pill.textContent = `ACWR ${acwr}`;
        badgesContainer.append(pill);
      }

      const hooper = OlympicoAnalysis.computeHooperIndex(athlete.latest);
      if (hooper !== null) {
        const pill = document.createElement("span");
        pill.className = "metric-pill metric-pill--hooper";
        pill.title = `Índice Hooper: ${hooper.total}/20 (Fad ${hooper.fatigue} · Son ${hooper.sleep} · Dor ${hooper.muscle} · Est ${hooper.stress})`;
        pill.textContent = `Hooper ${hooper.total}`;
        badgesContainer.append(pill);
      }

      const baseline = OlympicoAnalysis.personalBaseline(athlete, "loadScore");
      if (baseline.zScore !== null && Math.abs(baseline.zScore) >= 1.5) {
        const pill = document.createElement("span");
        pill.className = "metric-pill metric-pill--zscore";
        pill.title = `Z-Score de Desgaste Pessoal: ${baseline.zScore > 0 ? "+" : ""}${baseline.zScore} desvios`;
        pill.textContent = `Z ${baseline.zScore > 0 ? "+" : ""}${baseline.zScore}`;
        badgesContainer.append(pill);
      }
    }

    card.querySelector(".card__load").textContent = formatRatio(athlete.latest.loadScore);
    card.querySelector(".card__recovery").textContent = formatRatio(athlete.latest.recoveryScore);
    card.querySelector(".card__pain").textContent = formatRatio(athlete.latest.painLevel, 10);
    card.querySelector(".card__stress").textContent = formatRatio(athlete.latest.stressScore);

    const historyList = card.querySelector(".history__list");
    athlete.recentHistory.forEach((entry) => {
      const item = document.createElement("li");
      const left = document.createElement("span");
      const right = document.createElement("span");
      left.textContent = entry.timestampDisplay || "Sem horário";
      right.textContent = `Desgaste percebido ${formatRatio(entry.loadScore)} · Recuperação ${formatRatio(
        entry.recoveryScore
      )}`;
      item.append(left, right);
      historyList.append(item);
    });

    card.addEventListener("click", () => {
      selectAthlete(athlete.id);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectAthlete(athlete.id);
      }
    });

    fragment.append(card);
  });

  elements.athletesGrid.append(fragment);
}

function setLoading(isLoading) {
  elements.refreshButton.disabled = isLoading;
  elements.refreshButton.textContent = isLoading ? "Atualizando..." : "Atualizar";
}

function ensureSelections() {
  if (!state.selectedAthleteId && state.athletes.length) {
    state.selectedAthleteId = state.athletes[0].id;
  }

  const selectedAthlete = getSelectedAthlete();
  if (!state.selectedTeam) {
    state.selectedTeam = selectedAthlete?.category || state.categories[0] || "";
  }
}

async function loadAthletes() {
  setLoading(true);
  elements.errorState.classList.add("hidden");

  try {
    const response = await fetch(DEPLOYMENT.athletesUrl, { cache: "no-store" });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.details || payload.message || "Erro ao carregar dados.");
    }

    state.athletes = hydrateAthletes(payload.athletes);
    state.categories = payload.categories;
    state.updatedAt = payload.updatedAt;

    ensureSelections();
    populateCategorySelects();
    renderControls();
    renderExportButtons();
    renderStats();
    renderAthletes();
    renderPanel();
    setSidebarActive(
      state.activeSection === "physiotherapy"
        ? "physiotherapy"
        : state.activeSection === "attendance"
          ? "attendance"
        : state.activeSection === "calendar"
          ? "calendar"
          : state.viewMode === "team"
            ? "teams"
            : "athletes"
    );
    renderActiveWorkspace();
    renderRiskBanner();
    if (state.staffDrawerOpen) {
      renderStaffDrawer();
    }

    elements.updatedAt.textContent = payload.updatedAtLabel
      ? `Última atualização: ${payload.updatedAtLabel}`
      : "Sem data de atualização.";
  } catch (error) {
    elements.errorState.textContent = error.message;
    elements.errorState.classList.remove("hidden");
    elements.resultsCount.textContent = "Não foi possível carregar os atletas.";
    elements.athletesGrid.innerHTML = "";
    elements.detail.classList.add("detail--empty");
    elements.detailPlaceholder.classList.remove("hidden");
    elements.detailContent.classList.add("hidden");
    destroyCharts();
  } finally {
    setLoading(false);
  }
}

function updateMetricsControl(chartKey, checkedValues) {
  state.controls[chartKey].metrics = checkedValues.length ? checkedValues : [METRICS[0].key];
}

function buildPdfBackground(doc) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFillColor(13, 18, 50);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
  doc.setFillColor(243, 55, 74);
  doc.rect(0, 0, pageWidth, 12, "F");
  doc.setFillColor(36, 47, 117);
  doc.rect(0, 12, pageWidth, 12, "F");
}

function getTeamsByModality(modalityId) {
  return state.categories.filter(
    (category) => inferModalityId(category) === modalityId
  );
}

function getCrestDataUrl() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const image = document.querySelector(".sidebar__crest");

  if (!image?.complete) {
    return null;
  }

  canvas.width = image.naturalWidth || 240;
  canvas.height = image.naturalHeight || 240;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

function createChartBackgroundPlugin() {
  return {
    id: "pdf-background",
    beforeDraw(chart) {
      const { ctx, width, height } = chart;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    },
  };
}

async function renderChartImage(config, width = 1100, height = 420) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.style.position = "fixed";
  canvas.style.left = "-99999px";
  canvas.style.top = "0";
  document.body.append(canvas);
  const context = canvas.getContext("2d");

  const chart = new Chart(context, {
    ...config,
    plugins: [...(config.plugins || []), createChartBackgroundPlugin()],
    options: {
      animation: false,
      responsive: false,
      maintainAspectRatio: false,
      ...config.options,
    },
  });

  await new Promise((resolve) => requestAnimationFrame(resolve));
  const dataUrl = canvas.toDataURL("image/png");
  chart.destroy();
  canvas.remove();
  return dataUrl;
}

function buildExportTrendConfig(teamName) {
  const grouped = new Map();
  getAthletesByTeam(teamName).forEach((athlete) => {
    filterEntriesByPeriod(athlete.entries, "90").forEach((entry) => {
      const key = entry.reportedDate || entry.timestampDisplay;
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key).push(entry);
    });
  });

  const labels = Array.from(grouped.keys()).sort((left, right) => {
    const [ld, lm, ly] = left.split("/");
    const [rd, rm, ry] = right.split("/");
    return Date.parse(`${ly}-${lm}-${ld}`) - Date.parse(`${ry}-${rm}-${rd}`);
  });

  const metrics = ["loadScore", "recoveryScore", "stressScore"];

  return {
    type: "line",
    data: {
      labels,
      datasets: metrics.map((metricKey) => {
        const metric = getMetricByKey(metricKey);
        return {
          label: metric.label,
          data: labels.map((label) => aggregateEntries(grouped.get(label) || [], metricKey)),
          borderColor: metric.color,
          backgroundColor: `${metric.color}33`,
          borderWidth: 3,
          pointRadius: 3,
          tension: 0.35,
        };
      }),
    },
    options: {
      ...buildLineOptions(),
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: "#12183d",
            usePointStyle: true,
          },
        },
      },
      scales: {
        y: {
          min: 0,
          max: 10,
          ticks: { color: "#12183d", stepSize: 1 },
          grid: { color: "rgba(18, 24, 61, 0.12)" },
        },
        x: {
          ticks: { color: "#12183d" },
          grid: { display: false },
        },
      },
    },
  };
}

function buildExportRadarConfig(teamName) {
  const metrics = ["loadScore", "recoveryScore", "fatigueScore", "sleepScore", "stressScore"];

  return {
    type: "radar",
    data: {
      labels: metrics.map((metricKey) => getMetricByKey(metricKey).label),
      datasets: [
        {
          label: teamName,
          data: metrics.map((metricKey) =>
            normalizeForRadar(metricKey, getTeamAggregate(teamName, metricKey, "90"))
          ),
          borderColor: "#ff5b6b",
          backgroundColor: "rgba(255, 91, 107, 0.22)",
          pointBackgroundColor: "#ff5b6b",
          borderWidth: 3,
        },
        {
          label: "Média geral",
          data: metrics.map((metricKey) =>
            normalizeForRadar(
              metricKey,
              average(state.athletes.map((athlete) => aggregateAthlete(athlete, metricKey, "90")))
            )
          ),
          borderColor: "#7ea8ff",
          backgroundColor: "rgba(126, 168, 255, 0.16)",
          pointBackgroundColor: "#7ea8ff",
          borderWidth: 3,
        },
      ],
    },
    options: {
      ...buildRadarOptions(),
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: "#12183d",
            usePointStyle: true,
          },
        },
      },
      scales: {
        r: {
          min: 0,
          max: 5,
          ticks: {
            stepSize: 1,
            backdropColor: "#ffffff",
            color: "#12183d",
          },
          grid: { color: "rgba(18, 24, 61, 0.12)" },
          angleLines: { color: "rgba(18, 24, 61, 0.12)" },
          pointLabels: {
            color: "#12183d",
            font: { size: 11, family: "IBM Plex Sans", weight: "600" },
          },
        },
      },
    },
  };
}

function buildExportPercentileConfig(teamName) {
  const metrics = ["loadScore", "recoveryScore", "painLevel", "stressScore"];

  return {
    type: "bar",
    data: {
      labels: metrics.map((metricKey) => getMetricByKey(metricKey).label),
      datasets: [
        {
          label: "Percentil entre equipes",
          data: metrics.map((metricKey) =>
            percentile(getAllTeamsAggregate(metricKey, "latest"), getTeamAggregate(teamName, metricKey, "latest"))
          ),
          backgroundColor: ["#8d7bff", "#4fe0a2", "#ff5b6b", "#ff7fc0"],
          borderRadius: 999,
          borderSkipped: false,
        },
      ],
    },
    options: {
      indexAxis: "y",
      animation: false,
      responsive: false,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      scales: {
        x: {
          min: 0,
          max: 100,
          ticks: {
            color: "#12183d",
            callback(value) {
              return `${value}%`;
            },
          },
          grid: { color: "rgba(18, 24, 61, 0.12)" },
        },
        y: {
          ticks: { color: "#12183d" },
          grid: { display: false },
        },
      },
    },
  };
}

async function exportModalityPdf(modalityId, teamName = "") {
  if (state.exportInFlight) {
    return;
  }

  const modality = getModalityDefById(modalityId);
  const teams = getTeamsByModality(modalityId);

  if (!teams.length || !modality) {
    return;
  }

  state.exportInFlight = true;
  setExportButtonsBusy(true);

  try {
    const teamParam = teamName ? `&team=${encodeURIComponent(teamName)}` : "";
    const printUrl = `/print-report?modality=${encodeURIComponent(modalityId)}${teamParam}&v=${Date.now()}`;
    const printWindow = window.open(printUrl, "_blank", "noopener,noreferrer");

    if (!printWindow) {
      throw new Error("O navegador bloqueou a abertura do relatório para impressão.");
    }
  } catch (error) {
    console.error("Falha ao exportar PDF:", error);
    alert(error.message || "Não foi possível exportar este PDF agora.");
  } finally {
    state.exportInFlight = false;
    setExportButtonsBusy(false);
  }
}

async function exportWeeklyReportKit() {
  if (state.exportInFlight) {
    return;
  }

  state.exportInFlight = true;
  setExportButtonsBusy(true);

  try {
    const response = await fetch(`/api/export-weekly-kit?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) {
      const errorPayload = await response.json().catch(() => null);
      throw new Error(errorPayload?.message || "NÃ£o foi possÃ­vel gerar o kit semanal agora.");
    }

    const blob = await response.blob();
    const disposition = response.headers.get("content-disposition") || "";
    const fileName =
      disposition.match(/filename="([^"]+)"/)?.[1] ||
      disposition.match(/filename=([^;]+)/)?.[1]?.trim() ||
      "relatorios-semanais.zip";
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Falha ao gerar kit semanal:", error);
    alert(error.message || "NÃ£o foi possÃ­vel gerar o kit semanal agora.");
  } finally {
    state.exportInFlight = false;
    setExportButtonsBusy(false);
  }
}

elements.searchInput.addEventListener("input", (event) => {
  state.filters.search = event.target.value;
  renderAthletes();
});

elements.categoryFilter.addEventListener("change", (event) => {
  state.filters.category = event.target.value;
  if (event.target.value) {
    state.selectedTeam = event.target.value;
    elements.teamSelect.value = event.target.value;
    elements.calendarTeamSelect.value = event.target.value;
  }
  renderStats();
  renderAthletes();
  renderPanel();
  renderActiveWorkspace();
});

elements.teamSelect.addEventListener("change", (event) => {
  state.selectedTeam = event.target.value;
  elements.calendarTeamSelect.value = event.target.value;
  renderStats();
  renderPanel();
  renderActiveWorkspace();
});

elements.athleteModeButton.addEventListener("click", () => {
  state.activeSection = "panel";
  state.viewMode = "athlete";
  renderStats();
  renderAthletes();
  renderPanel();
  setSidebarActive("athletes");
  renderActiveWorkspace();
});

elements.teamModeButton.addEventListener("click", () => {
  state.activeSection = "panel";
  state.viewMode = "team";
  renderStats();
  renderAthletes();
  renderPanel();
  setSidebarActive("teams");
  renderActiveWorkspace();
});

elements.timelinePeriod.addEventListener("change", (event) => {
  state.controls.timeline.period = event.target.value;
  renderPanel();
});

elements.profilePeriod.addEventListener("change", (event) => {
  state.controls.profile.period = event.target.value;
  renderPanel();
});

elements.distributionPeriod.addEventListener("change", (event) => {
  state.controls.distribution.period = event.target.value;
  renderStats();
  renderAthletes();
  renderPanel();
});

elements.samplePeriod.addEventListener("change", (event) => {
  state.controls.sample.period = event.target.value;
  renderPanel();
});

elements.sampleMetric.addEventListener("change", (event) => {
  state.controls.sample.metric = event.target.value;
  renderPanel();
});

elements.timelineMetrics.addEventListener("change", () => {
  updateMetricsControl(
    "timeline",
    Array.from(elements.timelineMetrics.querySelectorAll("input:checked")).map((input) => input.value)
  );
  renderPanel();
});

elements.profileMetrics.addEventListener("change", () => {
  updateMetricsControl(
    "profile",
    Array.from(elements.profileMetrics.querySelectorAll("input:checked")).map((input) => input.value)
  );
  renderPanel();
});

elements.distributionMetrics.addEventListener("change", () => {
  updateMetricsControl(
    "distribution",
    Array.from(elements.distributionMetrics.querySelectorAll("input:checked")).map((input) => input.value)
  );
  renderPanel();
});

elements.refreshButton.addEventListener("click", () => {
  loadAthletes();
});

elements.physiotherapyRefresh.addEventListener("click", () => {
  loadPhysiotherapy(true);
});

elements.physiotherapySearch.addEventListener("input", (event) => {
  state.physiotherapy.filters.search = event.target.value;
  renderPhysiotherapy();
});

elements.physiotherapyModality.addEventListener("change", (event) => {
  state.physiotherapy.filters.modality = event.target.value;
  populatePhysiotherapyFilters();
  renderPhysiotherapy();
});

elements.physiotherapyTeam.addEventListener("change", (event) => {
  state.physiotherapy.filters.team = event.target.value;
  renderPhysiotherapy();
});

elements.physiotherapySeverity.addEventListener("change", (event) => {
  state.physiotherapy.filters.severity = event.target.value;
  renderPhysiotherapy();
});

elements.attendanceRefresh.addEventListener("click", () => loadAttendance(true));
elements.attendanceSearch.addEventListener("input", (event) => {
  state.attendance.filters.search = event.target.value;
  renderAttendance();
});
elements.attendanceModality.addEventListener("change", (event) => {
  state.attendance.filters.modality = event.target.value;
  populateAttendanceFilters();
  renderAttendance();
});
elements.attendanceTeam.addEventListener("change", (event) => {
  state.attendance.filters.team = event.target.value;
  renderAttendance();
});
elements.attendanceMatch.addEventListener("change", (event) => {
  state.attendance.filters.match = event.target.value;
  renderAttendance();
});

elements.staffOpenButton.addEventListener("click", () => {
  openStaffDrawer();
});

elements.staffCloseButton.addEventListener("click", () => {
  closeStaffDrawer();
});

elements.staffCloseBackdrop.addEventListener("click", () => {
  closeStaffDrawer();
});

document.addEventListener("keydown", handleStaffDrawerKeydown);

elements.staffModalityFilter.addEventListener("change", (event) => {
  state.staffModality = event.target.value;
  renderStaffDrawer();
});



elements.navPanelButton.addEventListener("click", () => {
  state.activeSection = "panel";
  setSidebarActive("panel");
  renderActiveWorkspace();
  elements.detail.scrollIntoView({ behavior: "smooth", block: "start" });
});

elements.navAthletesButton.addEventListener("click", () => {
  state.activeSection = "panel";
  state.viewMode = "athlete";
  renderStats();
  renderAthletes();
  renderPanel();
  setSidebarActive("athletes");
  renderActiveWorkspace();
  elements.athletesGrid.scrollIntoView({ behavior: "smooth", block: "start" });
});

elements.navTeamsButton.addEventListener("click", () => {
  state.activeSection = "panel";
  state.viewMode = "team";
  renderStats();
  renderAthletes();
  renderPanel();
  setSidebarActive("teams");
  renderActiveWorkspace();
  elements.detail.scrollIntoView({ behavior: "smooth", block: "start" });
});

elements.navCalendarButton.addEventListener("click", () => {
  state.activeSection = "calendar";
  setSidebarActive("calendar");
  renderActiveWorkspace();
  elements.calendarWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
});

elements.navPhysiotherapyButton.addEventListener("click", () => {
  state.activeSection = "physiotherapy";
  setSidebarActive("physiotherapy");
  renderActiveWorkspace();
  elements.physiotherapyWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
});

elements.navAttendanceButton.addEventListener("click", () => {
  state.activeSection = "attendance";
  setSidebarActive("attendance");
  renderActiveWorkspace();
  elements.attendanceWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
});

if (elements.navScienceButton) {
  elements.navScienceButton.addEventListener("click", () => {
    state.activeSection = "science";
    setSidebarActive("science");
    renderActiveWorkspace();
    elements.scienceWorkspace?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (elements.quickScienceButton) {
  elements.quickScienceButton.addEventListener("click", () => {
    state.activeSection = "science";
    setSidebarActive("science");
    renderActiveWorkspace();
    elements.scienceWorkspace?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (elements.navRiskButton) {
  elements.navRiskButton.addEventListener("click", () => {
    state.activeSection = "risk";
    setSidebarActive("risk");
    renderActiveWorkspace();
    elements.riskWorkspace?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (elements.quickRiskButton) {
  elements.quickRiskButton.addEventListener("click", () => {
    state.activeSection = "risk";
    setSidebarActive("risk");
    renderActiveWorkspace();
    elements.riskWorkspace?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (elements.riskBannerAction) {
  elements.riskBannerAction.addEventListener("click", () => {
    state.activeSection = "risk";
    setSidebarActive("risk");
    renderActiveWorkspace();
    elements.riskWorkspace?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (elements.riskRefreshBtn) {
  elements.riskRefreshBtn.addEventListener("click", () => {
    renderRiskWorkspace();
  });
}

if (elements.riskSearch) {
  elements.riskSearch.addEventListener("input", (e) => {
    state.risk.filters.search = e.target.value;
    renderRiskWorkspace();
  });
}

if (elements.riskModalityFilter) {
  elements.riskModalityFilter.addEventListener("change", (e) => {
    state.risk.filters.modality = e.target.value;
    renderRiskWorkspace();
  });
}

if (elements.riskCategoryFilter) {
  elements.riskCategoryFilter.addEventListener("change", (e) => {
    state.risk.filters.category = e.target.value;
    renderRiskWorkspace();
  });
}

if (elements.riskLevelFilter) {
  elements.riskLevelFilter.addEventListener("change", (e) => {
    state.risk.filters.level = e.target.value;
    renderRiskWorkspace();
  });
}

if (elements.navPainmapButton) {
  elements.navPainmapButton.addEventListener("click", () => {
    state.activeSection = "painmap";
    setSidebarActive("painmap");
    renderActiveWorkspace();
    elements.painmapWorkspace?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (elements.navSnapshotsButton) {
  elements.navSnapshotsButton.addEventListener("click", () => {
    state.activeSection = "snapshots";
    setSidebarActive("snapshots");
    renderActiveWorkspace();
    elements.snapshotsWorkspace?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

elements.calendarTeamSelect.addEventListener("change", (event) => {
  state.selectedTeam = event.target.value;
  elements.teamSelect.value = event.target.value;
  state.activeSection = "calendar";
  renderStats();
  renderPanel();
  setSidebarActive("calendar");
  renderActiveWorkspace();
});

elements.loginForm.addEventListener("submit", handleLogin);
elements.logoutButton.addEventListener("click", handleLogout);

if (isAuthenticated()) {
  showDashboard();
} else {
  showLogin();
}
