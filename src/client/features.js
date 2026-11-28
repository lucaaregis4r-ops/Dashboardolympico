// src/client/features.js
// Novas funcionalidades do Dashboard Olympico:
// 1. Gap Report — Atletas que treinaram sem fazer check-in
// 2. Mapa de Dores Anatômicas
// 3. Linha do Tempo Return-to-Play
// 4. Comparativo de Microciclos
// 5. Resumo para WhatsApp
// 6. Histórico de Snapshots Semanais

// ─────────────────────────────────────────────
// ESTADO DAS NOVAS FEATURES
// ─────────────────────────────────────────────
var featuresState = {
  painmap: {
    filters: { team: "", period: "30", minPain: 4 },
    loaded: false,
  },
  snapshots: {
    items: [],
    loaded: false,
    loading: false,
    error: "",
    filters: { team: "", weeks: 8 },
    chart: null,
  },
};

// ─────────────────────────────────────────────
// UTILITÁRIOS COMPARTILHADOS
// ─────────────────────────────────────────────

function escapeFeatHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatFeatDate(isoOrDate) {
  if (!isoOrDate) return "—";
  try {
    var d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
    return new Intl.DateTimeFormat("pt-BR").format(d);
  } catch (e) {
    return String(isoOrDate);
  }
}

/** Retorna a data no formato YYYY-MM-DD a partir de um timestamp ISO */
function isoToDateKey(isoString) {
  if (!isoString) return "";
  return String(isoString).slice(0, 10);
}

/** Retorna Segunda e Domingo da semana de uma data */
function getWeekBounds(date) {
  var d = new Date(date);
  var day = d.getUTCDay();
  var diffToMonday = (day === 0 ? -6 : 1 - day);
  var monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() + diffToMonday);
  var sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return {
    monday: monday.toISOString().slice(0, 10),
    sunday: sunday.toISOString().slice(0, 10),
  };
}

/** Retorna YYYY-WXX para uma data */
function getISOWeekLabel(date) {
  var d = new Date(date);
  var jan1 = new Date(d.getUTCFullYear(), 0, 1);
  var week = Math.ceil(((d - jan1) / 86400000 + jan1.getUTCDay() + 1) / 7);
  return d.getUTCFullYear() + "-W" + String(week).padStart(2, "0");
}

// ─────────────────────────────────────────────
// FEATURE 1: GAP REPORT
// ─────────────────────────────────────────────

/**
 * Computa o gap report: atletas que têm presença registrada na chamada
 * mas não fizeram check-in PSR no mesmo dia (últimos 7 dias).
 */
function computeGapReport(athletes, attendanceItems) {
  var today = new Date();
  var sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);

  // Mapa: "equipe|dataYYYY-MM-DD" -> Set de atletas com check-in
  var checkinByTeamDate = {};

  athletes.forEach(function (athlete) {
    var entries = athlete.entries || [];
    entries.forEach(function (entry) {
      var dateKey = isoToDateKey(entry.timestampIso || entry.date);
      if (!dateKey) return;
      var entryDate = new Date(dateKey);
      if (entryDate < sevenDaysAgo) return;
      var key = (athlete.category || "") + "|" + dateKey;
      if (!checkinByTeamDate[key]) checkinByTeamDate[key] = new Set();
      var nameNorm = (athlete.name || "").toUpperCase().trim();
      checkinByTeamDate[key].add(nameNorm);
    });
  });

  // Agrupa presença por equipe e data
  var presenceByTeamDate = {};
  (attendanceItems || []).forEach(function (item) {
    if (!item.sessions) return;
    item.sessions.forEach(function (session) {
      if (!session.present || !session.date) return;
      var entryDate = new Date(session.date);
      if (entryDate < sevenDaysAgo) return;
      var dateKey = session.date.slice(0, 10);
      var key = (item.teamName || "") + "|" + dateKey;
      if (!presenceByTeamDate[key]) {
        presenceByTeamDate[key] = {
          teamName: item.teamName || "",
          date: dateKey,
          presentNames: [],
        };
      }
      var athleteName = item.primaryAthleteName || item.attendanceName || "";
      presenceByTeamDate[key].presentNames.push(athleteName);
    });
  });

  // Cruza: quem esteve presente mas sem check-in
  var gapItems = [];
  Object.entries(presenceByTeamDate).forEach(function (entry) {
    var key = entry[0];
    var dayData = entry[1];
    var checkinsSet = checkinByTeamDate[key] || new Set();
    var missing = dayData.presentNames.filter(function (name) {
      return !checkinsSet.has(name.toUpperCase().trim());
    });
    if (missing.length > 0) {
      gapItems.push({
        teamName: dayData.teamName,
        date: dayData.date,
        missing: missing,
        totalPresent: dayData.presentNames.length,
        totalWithCheckin: dayData.presentNames.length - missing.length,
      });
    }
  });

  // Ordena por data descendente
  gapItems.sort(function (a, b) { return b.date.localeCompare(a.date); });
  return gapItems;
}

/**
 * Renderiza o Gap Report na seção de presença.
 * Chamado após loadAttendance().
 */
function renderGapReport(athletes, attendanceState) {
  var container = document.getElementById("gap-report-list");
  if (!container) return;

  if (!attendanceState.loaded) {
    container.innerHTML = '<p class="gap-report__empty">Carregue as presenças para ver o Gap Report.</p>';
    return;
  }

  var gapItems = computeGapReport(athletes, attendanceState.items);

  if (!gapItems.length) {
    container.innerHTML = '<p class="gap-report__empty">✅ Nenhum atleta treinou sem fazer check-in nos últimos 7 dias.</p>';
    return;
  }

  container.innerHTML = gapItems.map(function (item) {
    var pct = item.totalPresent > 0
      ? Math.round((item.totalWithCheckin / item.totalPresent) * 100)
      : 0;
    return [
      '<div class="gap-day">',
      '  <div class="gap-day__head">',
      '    <strong class="gap-day__team">' + escapeFeatHtml(item.teamName) + '</strong>',
      '    <span class="gap-day__date">' + formatFeatDate(item.date) + '</span>',
      '    <span class="gap-day__badge">' + item.totalWithCheckin + '/' + item.totalPresent + ' com check-in (' + pct + '%)</span>',
      '  </div>',
      '  <ul class="gap-day__list">',
      item.missing.map(function (name) {
        return '    <li>' + escapeFeatHtml(name) + '</li>';
      }).join(""),
      '  </ul>',
      '</div>',
    ].join("\n");
  }).join("\n");
}

// ─────────────────────────────────────────────
// FEATURE 2: MAPA DE DORES ANATÔMICAS
// ─────────────────────────────────────────────

// Regiões anatômicas e palavras-chave para classificação
var PAIN_REGIONS = [
  {
    id: "cabeca-pescoco",
    label: "Cabeça / Pescoço",
    keywords: ["CABECA", "PESCOCO", "CERVICAL", "CRANIO", "NUCA", "CABECA"],
    color: "#7c5cff",
  },
  {
    id: "ombro-braco",
    label: "Ombro / Braço",
    keywords: ["OMBRO", "BRACO", "BÍCEPS", "BICEPS", "TRÍCEPS", "TRICEPS", "MANGUITO", "DELTÓIDE", "DELTOIDE", "AXILA"],
    color: "#4246a6",
  },
  {
    id: "cotovelo-antebraco-pulso",
    label: "Cotovelo / Antebraço / Punho",
    keywords: ["COTOVELO", "ANTEBRACO", "PUNHO", "PULSO", "MÂOS", "MAOS", "DEDOS", "CARPO"],
    color: "#3b82f6",
  },
  {
    id: "coluna-lombar",
    label: "Coluna / Lombar",
    keywords: ["COLUNA", "LOMBAR", "COSTAS", "DORSAL", "LOMBO", "SPINE", "RAQUI", "SACRO"],
    color: "#df3046",
  },
  {
    id: "quadril-virilha",
    label: "Quadril / Virilha",
    keywords: ["QUADRIL", "VIRILHA", "ILIOPSOAS", "INGUINAL", "GLÚTEO", "GLUTEO", "ILIACO"],
    color: "#f59e0b",
  },
  {
    id: "coxa-isquio",
    label: "Coxa / Isquiotibiais",
    keywords: ["COXA", "ISQUIO", "ISQUIOTIBIAL", "FEMURAL", "FEMORAL", "QUADRICEPS", "ADUTOR", "ABDUTOR"],
    color: "#ec4899",
  },
  {
    id: "joelho",
    label: "Joelho",
    keywords: ["JOELHO", "PATELAR", "PATELA", "LIGAMENTO", "MENISCO", "CRUZADO"],
    color: "#168a64",
  },
  {
    id: "perna-panturrilha",
    label: "Perna / Panturrilha",
    keywords: ["PERNA", "PANTURRILHA", "GASTROCNÊMIO", "GASTROCNEMIO", "TIBIAL", "TIBIA", "SÓLEO", "SOLEO", "SHIN"],
    color: "#0ea5e9",
  },
  {
    id: "tornozelo-pe",
    label: "Tornozelo / Pé",
    keywords: ["TORNOZELO", "MALÉOLO", "MALEOLO", "PÉ", "PE ", "CALCANEO", "CALCÂNEO", "FASCITE", "PLANTAR", "AQUILES", "DEDOS DO"],
    color: "#8b5cf6",
  },
  {
    id: "outros",
    label: "Outras regiões",
    keywords: [],
    color: "#6b7280",
    isFallback: true,
  },
];

function classifyPainRegion(painAreaText) {
  if (!painAreaText) return "outros";
  var text = String(painAreaText).toUpperCase();
  for (var i = 0; i < PAIN_REGIONS.length; i++) {
    var region = PAIN_REGIONS[i];
    if (region.isFallback) continue;
    for (var j = 0; j < region.keywords.length; j++) {
      if (text.includes(region.keywords[j])) return region.id;
    }
  }
  return "outros";
}

function computePainMapData(athletes, filters) {
  var periodDays = filters.period === "all" ? Infinity : parseInt(filters.period, 10);
  var minPain = parseInt(filters.minPain, 10) || 1;
  var teamFilter = filters.team || "";

  var regionCounts = {};
  var regionAthletes = {};
  PAIN_REGIONS.forEach(function (r) {
    regionCounts[r.id] = 0;
    regionAthletes[r.id] = [];
  });

  var cutoff = periodDays === Infinity ? null : new Date();
  if (cutoff) cutoff.setDate(cutoff.getDate() - periodDays);

  athletes.forEach(function (athlete) {
    if (teamFilter && athlete.category !== teamFilter) return;
    var entries = athlete.entries || [];
    entries.forEach(function (entry) {
      // Filtra por período
      if (cutoff && entry.timestampIso) {
        if (new Date(entry.timestampIso) < cutoff) return;
      }
      var pain = Number(entry.painLevel);
      var area = entry.painArea || "";
      if (!area || pain < minPain) return;

      var regionId = classifyPainRegion(area);
      regionCounts[regionId] = (regionCounts[regionId] || 0) + 1;
      if (!regionAthletes[regionId]) regionAthletes[regionId] = [];
      regionAthletes[regionId].push({
        name: athlete.name,
        category: athlete.category,
        pain: pain,
        area: area,
        date: isoToDateKey(entry.timestampIso),
      });
    });
  });

  return { regionCounts: regionCounts, regionAthletes: regionAthletes };
}

function renderPainMap(athletes) {
  var regionsContainer = document.getElementById("painmap-regions");
  var athletesContainer = document.getElementById("painmap-athletes-list");
  var countEl = document.getElementById("painmap-results-count");
  var updatedEl = document.getElementById("painmap-updated-at");
  if (!regionsContainer) return;

  var filters = featuresState.painmap.filters;
  var data = computePainMapData(athletes, filters);

  var total = Object.values(data.regionCounts).reduce(function (a, b) { return a + b; }, 0);
  if (countEl) countEl.textContent = total + " relato" + (total === 1 ? "" : "s") + " de dor encontrado" + (total === 1 ? "" : "s");
  if (updatedEl) updatedEl.textContent = filters.period === "all" ? "Todo o histórico" : "Últimos " + filters.period + " dias";

  // Ordena regiões por contagem decrescente
  var sorted = PAIN_REGIONS.slice().sort(function (a, b) {
    return (data.regionCounts[b.id] || 0) - (data.regionCounts[a.id] || 0);
  });

  var maxCount = sorted[0] ? (data.regionCounts[sorted[0].id] || 0) : 1;

  regionsContainer.innerHTML = sorted.map(function (region) {
    var count = data.regionCounts[region.id] || 0;
    var widthPct = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0;
    return [
      '<div class="painmap-region" role="button" tabindex="0"',
      '  data-region="' + region.id + '"',
      '  aria-label="' + escapeFeatHtml(region.label) + ': ' + count + ' relatos"',
      '>',
      '  <div class="painmap-region__label">' + escapeFeatHtml(region.label) + '</div>',
      '  <div class="painmap-region__bar-wrap">',
      '    <div class="painmap-region__bar" style="width:' + widthPct + '%; background:' + region.color + '"></div>',
      '  </div>',
      '  <span class="painmap-region__count" style="color:' + region.color + '">' + count + '</span>',
      '</div>',
    ].join("\n");
  }).join("\n");

  // Detalhe da região selecionada
  if (athletesContainer) {
    // Renderiza top 3 regiões com atletas
    var withData = sorted.filter(function (r) { return data.regionCounts[r.id] > 0; }).slice(0, 3);
    if (!withData.length) {
      athletesContainer.innerHTML = '<p class="gap-report__empty">Nenhum relato de dor dentro dos filtros selecionados.</p>';
    } else {
      athletesContainer.innerHTML = withData.map(function (region) {
        var regionList = (data.regionAthletes[region.id] || [])
          .sort(function (a, b) { return b.pain - a.pain; })
          .slice(0, 10);
        return [
          '<div class="painmap-detail">',
          '  <h4 class="painmap-detail__title" style="color:' + region.color + '">',
          '    ' + escapeFeatHtml(region.label),
          '    <span class="painmap-detail__count">' + (data.regionCounts[region.id] || 0) + ' relatos</span>',
          '  </h4>',
          '  <div class="painmap-detail__list">',
          regionList.map(function (item) {
            return [
              '    <div class="painmap-athlete">',
              '      <span class="painmap-athlete__name">' + escapeFeatHtml(item.name) + '</span>',
              '      <span class="painmap-athlete__cat">' + escapeFeatHtml(item.category) + '</span>',
              '      <span class="painmap-athlete__pain" style="color:' + (item.pain >= 7 ? "#ff5b6b" : item.pain >= 4 ? "#ffbf55" : "#a7f4cf") + '">',
              '        EVA ' + item.pain + '/10',
              '      </span>',
              '      <span class="painmap-athlete__area">' + escapeFeatHtml(item.area) + '</span>',
              '      <span class="painmap-athlete__date">' + formatFeatDate(item.date) + '</span>',
              '    </div>',
            ].join("\n");
          }).join("\n"),
          '  </div>',
          '</div>',
        ].join("\n");
      }).join("\n");
    }
  }

  // Adiciona interatividade às regiões
  regionsContainer.querySelectorAll(".painmap-region").forEach(function (el) {
    el.addEventListener("click", function () {
      regionsContainer.querySelectorAll(".painmap-region").forEach(function (r) {
        r.classList.remove("painmap-region--active");
      });
      el.classList.add("painmap-region--active");
      var regionId = el.getAttribute("data-region");
      renderPainRegionDetail(regionId, data.regionAthletes[regionId] || []);
    });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") el.click();
    });
  });
}

function renderPainRegionDetail(regionId, athleteList) {
  var container = document.getElementById("painmap-athletes-list");
  if (!container) return;
  var region = PAIN_REGIONS.find(function (r) { return r.id === regionId; });
  if (!region) return;

  var sorted = athleteList.sort(function (a, b) { return b.pain - a.pain; });

  container.innerHTML = [
    '<div class="painmap-detail">',
    '  <h4 class="painmap-detail__title" style="color:' + region.color + '">',
    '    ' + escapeFeatHtml(region.label),
    '    <span class="painmap-detail__count">' + sorted.length + ' relatos</span>',
    '  </h4>',
    '  <div class="painmap-detail__list">',
    sorted.map(function (item) {
      var painColor = item.pain >= 7 ? "#ff5b6b" : item.pain >= 4 ? "#ffbf55" : "#a7f4cf";
      return [
        '    <div class="painmap-athlete">',
        '      <span class="painmap-athlete__name">' + escapeFeatHtml(item.name) + '</span>',
        '      <span class="painmap-athlete__cat">' + escapeFeatHtml(item.category) + '</span>',
        '      <span class="painmap-athlete__pain" style="color:' + painColor + '">EVA ' + item.pain + '/10</span>',
        '      <span class="painmap-athlete__area">' + escapeFeatHtml(item.area) + '</span>',
        '      <span class="painmap-athlete__date">' + formatFeatDate(item.date) + '</span>',
        '    </div>',
      ].join("\n");
    }).join("\n"),
    '  </div>',
    '</div>',
  ].join("\n");
}

// ─────────────────────────────────────────────
// FEATURE 3: RETURN-TO-PLAY (Linha do Tempo pós-alta)
// ─────────────────────────────────────────────

function computeRTPAthletes(physioItems, athletes) {
  var RTP_WINDOW_DAYS = 21;
  var today = new Date();

  // Atletas com veto parcial ou alta recente na fisioterapia
  var relevantPhysio = (physioItems || []).filter(function (item) {
    var veto = (item.veto || "").toUpperCase();
    var isPartialVeto = veto && veto !== "NAO" && veto !== "NÃO" && veto !== "SEM VETO";
    var isDischarge = item.isDischarge || (item.semaphore === "VERDE" && item.notes && item.notes.toUpperCase().includes("ALTA"));
    return isPartialVeto || isDischarge;
  });

  return relevantPhysio.map(function (physioItem) {
    // Encontra o atleta correspondente nos dados de bem-estar
    var athleteNameNorm = (physioItem.athleteName || "").toUpperCase().trim();
    var matchedAthlete = athletes.find(function (a) {
      return a.name.toUpperCase().trim() === athleteNameNorm ||
        a.name.toUpperCase().includes(athleteNameNorm.split(" ")[0]);
    });

    // Pega os últimos N entries do atleta
    var recentEntries = [];
    var trend = { pain: null, recovery: null, acwr: null };
    if (matchedAthlete) {
      var entries = (matchedAthlete.entries || []).slice(-14);
      recentEntries = entries.map(function (e) {
        return {
          date: isoToDateKey(e.timestampIso),
          pain: e.painLevel,
          recovery: e.recoveryScore,
          hooper: e.hooperIndex,
          acwr: e.acwr,
        };
      });
      if (entries.length >= 2) {
        var last = entries[entries.length - 1];
        var prev = entries[entries.length - 2];
        trend.pain = Number.isFinite(last.painLevel) && Number.isFinite(prev.painLevel)
          ? last.painLevel - prev.painLevel : null;
        trend.recovery = Number.isFinite(last.recoveryScore) && Number.isFinite(prev.recoveryScore)
          ? last.recoveryScore - prev.recoveryScore : null;
        trend.acwr = Number.isFinite(last.acwr) && Number.isFinite(prev.acwr)
          ? last.acwr - prev.acwr : null;
      }
    }

    return {
      physio: physioItem,
      athlete: matchedAthlete || null,
      recentEntries: recentEntries,
      trend: trend,
    };
  });
}

function renderRTPPanel(physioItems, athletes) {
  var panel = document.getElementById("rtp-panel");
  var list = document.getElementById("rtp-list");
  if (!panel || !list) return;

  var rtpData = computeRTPAthletes(physioItems, athletes);

  if (!rtpData.length) {
    panel.classList.add("hidden");
    return;
  }

  panel.classList.remove("hidden");

  list.innerHTML = rtpData.map(function (data) {
    var physio = data.physio;
    var athlete = data.athlete;
    var trend = data.trend;
    var veto = physio.veto || "—";
    var semColor = physio.semaphore === "VERDE" ? "#4fe0a2"
      : physio.semaphore === "AMARELO" ? "#ffbf55"
      : physio.semaphore === "VERMELHO" ? "#ff5b6b"
      : "#6b7280";

    var latestEntry = data.recentEntries[data.recentEntries.length - 1];

    function trendArrow(val) {
      if (val === null) return "—";
      return val > 0.2 ? "↑ " + val.toFixed(1) : val < -0.2 ? "↓ " + Math.abs(val).toFixed(1) : "→ estável";
    }

    return [
      '<div class="rtp-card">',
      '  <div class="rtp-card__head">',
      '    <div>',
      '      <span class="rtp-card__category">' + escapeFeatHtml(physio.teamName || physio.modalityId || "") + '</span>',
      '      <strong class="rtp-card__name">' + escapeFeatHtml(physio.athleteName || "") + '</strong>',
      '    </div>',
      '    <span class="rtp-card__semaphore" style="background:' + semColor + '">',
      '      ' + escapeFeatHtml(physio.semaphore || "?") + ' · ' + escapeFeatHtml(veto),
      '    </span>',
      '  </div>',
      '  <p class="rtp-card__notes">' + escapeFeatHtml((physio.notes || "").slice(0, 150)) + '</p>',
      athlete ? [
        '  <div class="rtp-card__wellness">',
        '    <span class="rtp-card__wellness-label">Dados PSR mais recentes:</span>',
        '    <div class="rtp-card__metrics">',
        '      <span>Dor: <strong style="color:' + (latestEntry && latestEntry.pain >= 6 ? "#ff5b6b" : "#a7f4cf") + '">' + (latestEntry ? latestEntry.pain + '/10' : '—') + '</strong></span>',
        '      <span>Recuperação: <strong>' + (latestEntry && latestEntry.recovery != null ? latestEntry.recovery.toFixed(1) : '—') + '</strong></span>',
        '      <span>ACWR: <strong>' + (latestEntry && latestEntry.acwr != null ? latestEntry.acwr.toFixed(2) : '—') + '</strong></span>',
        '    </div>',
        '    <div class="rtp-card__trends">',
        '      <span>Dor: ' + trendArrow(trend.pain) + '</span>',
        '      <span>Recuperação: ' + trendArrow(trend.recovery) + '</span>',
        '    </div>',
        '  </div>',
      ].join("\n") : '  <p class="rtp-card__no-wellness">Sem dados de check-in vinculados.</p>',
      '</div>',
    ].join("\n");
  }).join("\n");
}

// ─────────────────────────────────────────────
// FEATURE 4: COMPARATIVO DE MICROCICLOS
// ─────────────────────────────────────────────

function computeMicrocycleData(athleteOrAthletes, updatedAt) {
  var now = updatedAt ? new Date(updatedAt) : new Date();
  var currentWeek = getWeekBounds(now);
  var prevWeekDate = new Date(now);
  prevWeekDate.setDate(prevWeekDate.getDate() - 7);
  var prevWeek = getWeekBounds(prevWeekDate);

  var athletes = Array.isArray(athleteOrAthletes) ? athleteOrAthletes : [athleteOrAthletes];

  function avgEntries(entries, dateFrom, dateTo, metricKey) {
    var valid = entries.filter(function (e) {
      var d = isoToDateKey(e.timestampIso);
      return d >= dateFrom && d <= dateTo && Number.isFinite(Number(e[metricKey]));
    });
    if (!valid.length) return null;
    var sum = valid.reduce(function (acc, e) { return acc + Number(e[metricKey]); }, 0);
    return Math.round((sum / valid.length) * 10) / 10;
  }

  function computeForGroup(entries) {
    return {
      hooper: avgEntries(entries, currentWeek.monday, currentWeek.sunday, "hooperIndex"),
      hooperPrev: avgEntries(entries, prevWeek.monday, prevWeek.sunday, "hooperIndex"),
      recovery: avgEntries(entries, currentWeek.monday, currentWeek.sunday, "recoveryScore"),
      recoveryPrev: avgEntries(entries, prevWeek.monday, prevWeek.sunday, "recoveryScore"),
      load: avgEntries(entries, currentWeek.monday, currentWeek.sunday, "loadScore"),
      loadPrev: avgEntries(entries, prevWeek.monday, prevWeek.sunday, "loadScore"),
      pain: avgEntries(entries, currentWeek.monday, currentWeek.sunday, "painLevel"),
      painPrev: avgEntries(entries, prevWeek.monday, prevWeek.sunday, "painLevel"),
      checkins: entries.filter(function (e) {
        var d = isoToDateKey(e.timestampIso);
        return d >= currentWeek.monday && d <= currentWeek.sunday;
      }).length,
    };
  }

  var allEntries = [];
  athletes.forEach(function (a) { allEntries = allEntries.concat(a.entries || []); });

  return {
    current: currentWeek,
    prev: prevWeek,
    metrics: computeForGroup(allEntries),
    athleteCount: athletes.length,
  };
}

function renderMicrocyclePanel(athleteOrAthletes, updatedAt, teamName) {
  var panel = document.getElementById("microcycle-panel");
  var grid = document.getElementById("microcycle-grid");
  if (!panel || !grid) return;

  var data = computeMicrocycleData(athleteOrAthletes, updatedAt);
  var m = data.metrics;

  function delta(current, prev, lowerIsBetter) {
    if (current === null || prev === null) return "";
    var diff = current - prev;
    if (Math.abs(diff) < 0.05) return '<span class="mc-delta mc-delta--neutral">→ estável</span>';
    var isGood = lowerIsBetter ? diff < 0 : diff > 0;
    var cls = isGood ? "mc-delta--good" : "mc-delta--bad";
    var sign = diff > 0 ? "+" : "";
    return '<span class="mc-delta ' + cls + '">' + sign + diff.toFixed(1) + '</span>';
  }

  var rows = [
    {
      label: "Desgaste percebido",
      current: m.load,
      prev: m.loadPrev,
      lowerBetter: true,
      format: function (v) { return v != null ? v.toFixed(1) + "/5" : "—"; },
    },
    {
      label: "Recuperação",
      current: m.recovery,
      prev: m.recoveryPrev,
      lowerBetter: false,
      format: function (v) { return v != null ? v.toFixed(1) + "/5" : "—"; },
    },
    {
      label: "Índice Hooper",
      current: m.hooper,
      prev: m.hooperPrev,
      lowerBetter: true,
      format: function (v) { return v != null ? v.toFixed(1) + "/20" : "—"; },
    },
    {
      label: "Dor (EVA)",
      current: m.pain,
      prev: m.painPrev,
      lowerBetter: true,
      format: function (v) { return v != null ? v.toFixed(1) + "/10" : "—"; },
    },
    {
      label: "Check-ins esta semana",
      current: m.checkins,
      prev: null,
      lowerBetter: false,
      format: function (v) { return v != null ? String(v) : "—"; },
    },
  ];

  panel.classList.remove("hidden");

  grid.innerHTML = rows.map(function (row) {
    return [
      '<div class="mc-metric">',
      '  <span class="mc-metric__label">' + escapeFeatHtml(row.label) + '</span>',
      '  <div class="mc-metric__values">',
      '    <div class="mc-metric__current">',
      '      <span class="mc-metric__tag">Esta semana</span>',
      '      <strong>' + row.format(row.current) + '</strong>',
      '    </div>',
      row.prev !== null ? [
        '    <div class="mc-metric__prev">',
        '      <span class="mc-metric__tag">Semana anterior</span>',
        '      <span>' + row.format(row.prev) + '</span>',
        '    </div>',
        '    ' + delta(row.current, row.prev, row.lowerBetter),
      ].join("\n") : '    <div class="mc-metric__prev"><span class="mc-metric__tag">Semana anterior</span><span>—</span></div>',
      '  </div>',
      '</div>',
    ].join("\n");
  }).join("\n");
}

// ─────────────────────────────────────────────
// FEATURE 5: RESUMO WHATSAPP
// ─────────────────────────────────────────────

function buildWhatsAppSummary(teamName, athletes, physioItems, attendanceSummary, updatedAt) {
  var teamAthletes = athletes.filter(function (a) { return !teamName || a.category === teamName; });
  if (!teamAthletes.length) return "Sem atletas para esta equipe.";

  // Métricas da semana
  var microcycle = computeMicrocycleData(teamAthletes, updatedAt);
  var m = microcycle.metrics;

  // Atletas em atenção
  var eligibles = OlympicoAnalysis
    ? OlympicoAnalysis.getAnalysisEligibleAthletes(teamAthletes, updatedAt)
    : teamAthletes;
  var attentionItems = OlympicoAnalysis
    ? OlympicoAnalysis.buildAttentionItems(eligibles, updatedAt)
    : [];
  var highAttention = attentionItems.filter(function (i) { return i.tone === "critical" || i.tone === "risk"; });

  // Status fisioterapia para a equipe
  var teamPhysio = (physioItems || []).filter(function (item) {
    if (!teamName) return true;
    var matchName = (item.teamName || "").toUpperCase();
    var matchTeam = teamName.toUpperCase();
    return matchName.includes(matchTeam.split(" ")[0]);
  });
  var withVeto = teamPhysio.filter(function (item) {
    var veto = (item.veto || "").toUpperCase();
    return veto && veto !== "NAO" && veto !== "NÃO" && veto !== "SEM VETO";
  });

  var dateStr = updatedAt
    ? new Intl.DateTimeFormat("pt-BR").format(new Date(updatedAt))
    : new Intl.DateTimeFormat("pt-BR").format(new Date());

  var lines = [];
  lines.push("🏆 *Dashboard Olympico — " + (teamName || "Todas as equipes") + "*");
  lines.push("📅 Data de referência: " + dateStr);
  lines.push("");
  lines.push("📊 *Indicadores desta semana*");
  lines.push("• Desgaste percebido: " + (m.load != null ? m.load.toFixed(1) + "/5" : "—") + (m.loadPrev != null ? " (anterior: " + m.loadPrev.toFixed(1) + ")" : ""));
  lines.push("• Recuperação: " + (m.recovery != null ? m.recovery.toFixed(1) + "/5" : "—") + (m.recoveryPrev != null ? " (anterior: " + m.recoveryPrev.toFixed(1) + ")" : ""));
  lines.push("• Índice Hooper: " + (m.hooper != null ? m.hooper.toFixed(1) + "/20" : "—") + (m.hooperPrev != null ? " (anterior: " + m.hooperPrev.toFixed(1) + ")" : ""));
  lines.push("• Dor média: " + (m.pain != null ? m.pain.toFixed(1) + "/10" : "—") + (m.painPrev != null ? " (anterior: " + m.painPrev.toFixed(1) + ")" : ""));
  lines.push("• Check-ins esta semana: " + (m.checkins || 0) + " de " + teamAthletes.length + " atletas");
  lines.push("");

  if (highAttention.length) {
    lines.push("⚠️ *Atletas em atenção (" + highAttention.length + ")*");
    highAttention.slice(0, 5).forEach(function (item) {
      lines.push("• " + item.athlete.name + " — " + item.primaryReason);
    });
    if (highAttention.length > 5) lines.push("  ... e mais " + (highAttention.length - 5));
    lines.push("");
  } else {
    lines.push("✅ Nenhum atleta com sinais de atenção esta semana");
    lines.push("");
  }

  if (withVeto.length) {
    lines.push("🏥 *Fisioterapia — veto parcial (" + withVeto.length + ")*");
    withVeto.slice(0, 5).forEach(function (item) {
      lines.push("• " + item.athleteName + " — " + item.veto);
    });
    if (withVeto.length > 5) lines.push("  ... e mais " + (withVeto.length - 5));
    lines.push("");
  }

  lines.push("_Dados descritivos — suporte à comissão técnica_");
  lines.push("_Os indicadores representam tendências de prontidão e resposta fisiológica_");

  return lines.join("\n");
}

function copyWhatsAppSummary(teamName, athletes, physioItems, attendanceSummary, updatedAt) {
  var text = buildWhatsAppSummary(teamName, athletes, physioItems, attendanceSummary, updatedAt);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () {
      showCopyFeedback("✅ Resumo copiado! Cole no WhatsApp.");
    }).catch(function () {
      fallbackCopy(text);
    });
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  var ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showCopyFeedback("✅ Resumo copiado! Cole no WhatsApp.");
  } catch (e) {
    showCopyFeedback("Não foi possível copiar. Tente manualmente.");
  }
  document.body.removeChild(ta);
}

function showCopyFeedback(msg) {
  var btn = document.getElementById("whatsapp-copy-btn");
  if (!btn) return;
  var original = btn.textContent;
  btn.textContent = msg;
  btn.disabled = true;
  setTimeout(function () {
    btn.textContent = original;
    btn.disabled = false;
  }, 3000);
}

// ─────────────────────────────────────────────
// FEATURE 6: SNAPSHOTS SEMANAIS
// ─────────────────────────────────────────────

var SNAPSHOTS_URL = "/api/snapshots";
var SNAPSHOTS_SAVE_URL = "/api/snapshots/save";

async function loadSnapshots(force) {
  var fsState = featuresState.snapshots;
  if (fsState.loading || (fsState.loaded && !force)) {
    renderSnapshotsWorkspace();
    return;
  }
  fsState.loading = true;
  fsState.error = "";
  renderSnapshotsWorkspace();
  try {
    var url = DEPLOYMENT.staticHosting
      ? (DEPLOYMENT.athletesUrl.replace("athletes.json", "snapshots.json") || "./data/snapshots.json")
      : SNAPSHOTS_URL;
    var response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("Sem snapshots disponíveis.");
    var payload = await response.json();
    fsState.items = Array.isArray(payload.snapshots) ? payload.snapshots
      : Array.isArray(payload) ? payload : [];
    fsState.loaded = true;
    populateSnapshotFilters();
  } catch (err) {
    fsState.error = err.message || "Erro ao carregar snapshots.";
  } finally {
    fsState.loading = false;
    renderSnapshotsWorkspace();
  }
}

async function saveSnapshot() {
  if (DEPLOYMENT.staticHosting) return;
  try {
    var btn = document.getElementById("snapshots-save-btn");
    if (btn) { btn.disabled = true; btn.textContent = "Salvando..."; }
    var response = await fetch(SNAPSHOTS_SAVE_URL, { method: "POST", cache: "no-store" });
    if (!response.ok) throw new Error("Falha ao salvar snapshot.");
    featuresState.snapshots.loaded = false;
    await loadSnapshots(true);
    if (btn) { btn.textContent = "✅ Salvo!"; setTimeout(function () { if (btn) { btn.disabled = false; btn.textContent = "Salvar snapshot atual"; } }, 2500); }
  } catch (err) {
    var btn2 = document.getElementById("snapshots-save-btn");
    if (btn2) { btn2.disabled = false; btn2.textContent = "Salvar snapshot atual"; }
    console.error("Falha ao salvar snapshot:", err);
  }
}

function populateSnapshotFilters() {
  var teamSelect = document.getElementById("snapshots-team");
  if (!teamSelect) return;
  var teams = new Set();
  featuresState.snapshots.items.forEach(function (snap) {
    (snap.teams || []).forEach(function (t) { teams.add(t.teamName); });
  });
  var options = ['<option value="">Todas as equipes</option>'];
  Array.from(teams).sort().forEach(function (t) {
    options.push('<option value="' + escapeFeatHtml(t) + '">' + escapeFeatHtml(t) + '</option>');
  });
  teamSelect.innerHTML = options.join("");
  if (featuresState.snapshots.filters.team) teamSelect.value = featuresState.snapshots.filters.team;
}

function getFilteredSnapshots() {
  var filters = featuresState.snapshots.filters;
  var maxWeeks = parseInt(filters.weeks, 10) || 8;
  var items = featuresState.snapshots.items.slice(0, maxWeeks);

  if (!filters.team) return items;

  return items.map(function (snap) {
    return Object.assign({}, snap, {
      teams: (snap.teams || []).filter(function (t) { return t.teamName === filters.team; }),
    });
  }).filter(function (snap) { return snap.teams.length > 0; });
}

function renderSnapshotsChart(snapshots) {
  var canvas = document.getElementById("snapshots-chart");
  if (!canvas) return;

  // Destrói chart anterior
  if (featuresState.snapshots.chart) {
    featuresState.snapshots.chart.destroy();
    featuresState.snapshots.chart = null;
  }

  if (!snapshots.length) return;

  // Coleta semanas (eixo x) e dados por equipe
  var weeks = snapshots.map(function (s) { return s.weekLabel || s.week || ""; }).reverse();
  var teamMap = {};
  var CHART_COLORS = ["#4246a6", "#df3046", "#168a64", "#f59e0b", "#ec4899", "#0ea5e9"];
  var colorIndex = 0;

  snapshots.forEach(function (snap) {
    (snap.teams || []).forEach(function (t) {
      if (!teamMap[t.teamName]) {
        teamMap[t.teamName] = { hooper: [], color: CHART_COLORS[colorIndex++ % CHART_COLORS.length] };
        for (var i = 0; i < snapshots.length; i++) teamMap[t.teamName].hooper.push(null);
      }
    });
  });

  var reversedSnaps = snapshots.slice().reverse();
  reversedSnaps.forEach(function (snap, index) {
    (snap.teams || []).forEach(function (t) {
      if (teamMap[t.teamName]) {
        teamMap[t.teamName].hooper[index] = t.avgHooper != null ? Math.round(t.avgHooper * 10) / 10 : null;
      }
    });
  });

  var datasets = Object.entries(teamMap).map(function (entry) {
    return {
      label: entry[0],
      data: entry[1].hooper,
      borderColor: entry[1].color,
      backgroundColor: entry[1].color + "22",
      borderWidth: 2,
      pointRadius: 4,
      tension: 0.3,
    };
  });

  if (typeof Chart === "undefined") return;

  featuresState.snapshots.chart = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: { labels: weeks, datasets: datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { position: "bottom", labels: { color: "#1c2442", usePointStyle: true } },
        tooltip: {
          callbacks: {
            label: function (ctx) { return ctx.dataset.label + ": " + (ctx.parsed.y != null ? ctx.parsed.y + "/20" : "—"); },
          },
        },
      },
      scales: {
        x: { ticks: { color: "#1c2442" }, grid: { color: "rgba(28,36,66,0.08)" } },
        y: {
          min: 4, max: 20,
          ticks: { color: "#1c2442", callback: function (v) { return v + "/20"; } },
          grid: { color: "rgba(28,36,66,0.08)" },
          title: { display: true, text: "Índice Hooper", color: "#1c2442" },
        },
      },
    },
  });
}

function renderSnapshotsTable(snapshots) {
  var tbody = document.getElementById("snapshots-table-body");
  if (!tbody) return;

  var rows = [];
  snapshots.slice().reverse().forEach(function (snap) {
    (snap.teams || []).forEach(function (t) {
      rows.push([
        '<tr>',
        '  <td>' + escapeFeatHtml(snap.weekLabel || snap.week || "") + '</td>',
        '  <td>' + escapeFeatHtml(t.teamName || "") + '</td>',
        '  <td>' + (t.athleteCount || 0) + '</td>',
        '  <td>' + (t.avgHooper != null ? t.avgHooper.toFixed(1) + "/20" : "—") + '</td>',
        '  <td>' + (t.avgRecovery != null ? t.avgRecovery.toFixed(1) + "/5" : "—") + '</td>',
        '  <td>' + (t.avgACWR != null ? t.avgACWR.toFixed(2) : "—") + '</td>',
        '  <td>' + (t.avgPain != null ? t.avgPain.toFixed(1) + "/10" : "—") + '</td>',
        '  <td>' + (t.attentionCount || 0) + '</td>',
        '</tr>',
      ].join("\n"));
    });
  });

  tbody.innerHTML = rows.join("\n") || '<tr><td colspan="8">Sem dados disponíveis.</td></tr>';
}

function renderSnapshotsWorkspace() {
  var fsState = featuresState.snapshots;
  var countEl = document.getElementById("snapshots-count");
  var saveBtn = document.getElementById("snapshots-save-btn");
  var countResults = document.getElementById("snapshots-results-count");

  if (countEl) countEl.textContent = fsState.items.length + " snapshot" + (fsState.items.length === 1 ? "" : "s");
  if (saveBtn && DEPLOYMENT.staticHosting) saveBtn.style.display = "none";

  if (fsState.loading && !fsState.loaded) {
    if (countResults) countResults.textContent = "Carregando snapshots...";
    return;
  }

  if (fsState.error) {
    if (countResults) countResults.textContent = fsState.error;
    return;
  }

  var filtered = getFilteredSnapshots();
  var totalTeamRows = filtered.reduce(function (acc, s) { return acc + (s.teams || []).length; }, 0);
  if (countResults) countResults.textContent = filtered.length + " semana" + (filtered.length === 1 ? "" : "s") + " — " + totalTeamRows + " registros de equipe";

  renderSnapshotsChart(filtered);
  renderSnapshotsTable(filtered);
}

// ─────────────────────────────────────────────
// WIRING — Conecta as features ao DOM
// ─────────────────────────────────────────────

function initFeatures() {
  // Filtros do mapa de dores
  var painmapTeam = document.getElementById("painmap-team");
  var painmapPeriod = document.getElementById("painmap-period");
  var painmapMinPain = document.getElementById("painmap-min-pain");

  if (painmapTeam) {
    painmapTeam.addEventListener("change", function (e) {
      featuresState.painmap.filters.team = e.target.value;
      renderPainMap(typeof state !== "undefined" ? state.athletes : []);
    });
  }
  if (painmapPeriod) {
    painmapPeriod.addEventListener("change", function (e) {
      featuresState.painmap.filters.period = e.target.value;
      renderPainMap(typeof state !== "undefined" ? state.athletes : []);
    });
  }
  if (painmapMinPain) {
    painmapMinPain.addEventListener("change", function (e) {
      featuresState.painmap.filters.minPain = parseInt(e.target.value, 10);
      renderPainMap(typeof state !== "undefined" ? state.athletes : []);
    });
  }

  // Botão salvar snapshot
  var saveBtn = document.getElementById("snapshots-save-btn");
  if (saveBtn) {
    saveBtn.addEventListener("click", function () { saveSnapshot(); });
  }

  // Filtros de snapshots
  var snapsTeam = document.getElementById("snapshots-team");
  if (snapsTeam) {
    snapsTeam.addEventListener("change", function (e) {
      featuresState.snapshots.filters.team = e.target.value;
      renderSnapshotsWorkspace();
    });
  }
  var snapsWeeks = document.getElementById("snapshots-weeks");
  if (snapsWeeks) {
    snapsWeeks.addEventListener("change", function (e) {
      featuresState.snapshots.filters.weeks = parseInt(e.target.value, 10);
      renderSnapshotsWorkspace();
    });
  }

  // Botão WhatsApp
  var waBtn = document.getElementById("whatsapp-copy-btn");
  if (waBtn) {
    waBtn.addEventListener("click", function () {
      var teamName = typeof state !== "undefined" ? (state.selectedTeam || "") : "";
      var athletes = typeof state !== "undefined" ? state.athletes : [];
      var physioItems = typeof state !== "undefined" ? state.physiotherapy.items : [];
      var updatedAt = typeof state !== "undefined" ? state.updatedAt : null;
      copyWhatsAppSummary(teamName, athletes, physioItems, {}, updatedAt);
    });
  }
}

// Aguarda o DOM estar pronto
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initFeatures);
} else {
  initFeatures();
}
