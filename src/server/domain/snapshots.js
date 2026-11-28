// src/server/domain/snapshots.js
// Gerencia snapshots semanais das métricas de equipes para acompanhamento histórico.

const fs = require("fs/promises");
const path = require("path");
const paths = require("../config/paths");

const SNAPSHOTS_DIR = path.join(paths.dataDir, "snapshots");

/**
 * Retorna o rótulo da semana ISO 8601 atual no formato 'YYYY-WXX'.
 * Ex.: '2026-W48'
 */
function getCurrentWeekLabel() {
  const now = new Date();
  const year = now.getUTCFullYear();
  // Calcula o número da semana ISO (semana começa na segunda-feira)
  const startOfYear = new Date(Date.UTC(year, 0, 1));
  const dayOfYear = Math.floor((now - startOfYear) / 86400000) + 1;
  const startDayOfWeek = startOfYear.getUTCDay() || 7; // 1 = seg, 7 = dom
  // Número da semana ISO usando o algoritmo padrão
  const isoWeek = Math.ceil((dayOfYear + startDayOfWeek - 2) / 7);
  const weekLabel = String(isoWeek).padStart(2, "0");
  return `${year}-W${weekLabel}`;
}

/**
 * Retorna o caminho absoluto do arquivo de snapshot para uma semana.
 * @param {string} weekLabel — Ex.: '2026-W48'
 */
function getSnapshotPath(weekLabel) {
  return path.join(SNAPSHOTS_DIR, `${weekLabel}.json`);
}

/**
 * Calcula a média de um array de números, ignorando nulos/NaN.
 * @param {Array<number|null|undefined>} values
 * @returns {number|null}
 */
function safeAverage(values) {
  const valid = values.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (!valid.length) return null;
  return Math.round((valid.reduce((sum, v) => sum + v, 0) / valid.length) * 100) / 100;
}

/**
 * Constrói o resumo de equipe a partir dos dados de atletas e presença.
 * @param {object} athletesPayload — resultado de fetchAthletesData()
 * @param {object} attendancePayload — resultado do handleAttendanceApi (roster + items)
 */
function buildTeamSummaries(athletesPayload, attendancePayload) {
  const athletes = athletesPayload.athletes || [];
  const categories = athletesPayload.categories || [];
  const attendanceItems = attendancePayload.items || [];

  // Mapa de modalidade por nome de equipe
  const modalityByTeam = new Map();
  for (const item of attendanceItems) {
    if (item.teamName && item.modalityId && !modalityByTeam.has(item.teamName)) {
      modalityByTeam.set(item.teamName, item.modalityId);
    }
  }

  // Presença por equipe: { weeklyPresent, weeklySessions }
  const attendanceByTeam = new Map();
  for (const item of attendanceItems) {
    if (!item.teamName) continue;
    if (!attendanceByTeam.has(item.teamName)) {
      attendanceByTeam.set(item.teamName, { weeklyPresent: 0, weeklySessions: 0 });
    }
    const acc = attendanceByTeam.get(item.teamName);
    if (Number.isFinite(item.weeklyPresent)) acc.weeklyPresent += item.weeklyPresent;
    if (Number.isFinite(item.weeklySessions)) acc.weeklySessions += item.weeklySessions;
  }

  return categories.map((teamName) => {
    const teamAthletes = athletes.filter(
      (athlete) => athlete.category === teamName && athlete.isActive
    );

    const hoopers = teamAthletes.map((a) => a.latest?.loadScore);
    const recoveries = teamAthletes.map((a) => a.latest?.muscleScore); // proxy de recuperação disponível
    const pains = teamAthletes.map((a) => a.latest?.painLevel);
    const desgastes = teamAthletes.map((a) => a.latest?.fatigueScore);

    // Conta atletas em atenção (status critical ou warning)
    const attentionCount = teamAthletes.filter(
      (a) => a.status?.id === "critical" || a.status?.id === "warning"
    ).length;

    // Taxa de presença semanal
    const att = attendanceByTeam.get(teamName);
    const attendanceRate =
      att && att.weeklySessions
        ? Math.round((att.weeklyPresent / att.weeklySessions) * 1000) / 10
        : null;

    return {
      teamName,
      modalityId: modalityByTeam.get(teamName) || null,
      athleteCount: teamAthletes.length,
      avgHooper: safeAverage(hoopers),
      avgRecovery: safeAverage(recoveries),
      avgACWR: null, // EWMA/ACWR requer séries históricas não disponíveis aqui de forma direta
      avgPain: safeAverage(pains),
      avgDesgaste: safeAverage(desgastes),
      attentionCount,
      attendanceRate,
    };
  });
}

/**
 * Garante que o diretório de snapshots existe.
 * Falha silenciosamente se não for gravável.
 * @returns {Promise<boolean>} — true se o diretório está disponível
 */
async function ensureSnapshotsDir() {
  try {
    await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
    return true;
  } catch (error) {
    console.warn("Nao foi possivel criar o diretorio de snapshots:", error.message);
    return false;
  }
}

/**
 * Salva o snapshot da semana atual a partir dos dados ao vivo.
 * @param {object} athletesPayload — resultado de fetchAthletesData()
 * @param {object} attendancePayload — objeto com campo 'items' (roster filtrado)
 * @returns {Promise<object>} — snapshot salvo
 */
async function saveSnapshot(athletesPayload, attendancePayload) {
  const weekLabel = getCurrentWeekLabel();
  const generatedAt = new Date().toISOString();
  const teams = buildTeamSummaries(athletesPayload, attendancePayload);

  const snapshot = { weekLabel, generatedAt, teams };

  const available = await ensureSnapshotsDir();
  if (!available) {
    console.warn("Snapshot nao salvo: diretorio indisponivel.");
    return snapshot;
  }

  try {
    await fs.writeFile(getSnapshotPath(weekLabel), JSON.stringify(snapshot, null, 2), "utf8");
  } catch (error) {
    console.warn("Nao foi possivel salvar o snapshot semanal:", error.message);
  }

  return snapshot;
}

/**
 * Carrega os últimos N snapshots semanais ordenados por data (mais recente primeiro).
 * @param {number} nWeeks — número máximo de semanas a carregar (padrão: 12)
 * @returns {Promise<object[]>}
 */
async function loadSnapshots(nWeeks) {
  const weeks = typeof nWeeks === "number" && nWeeks > 0 ? nWeeks : 12;

  try {
    await ensureSnapshotsDir();
    const files = await fs.readdir(SNAPSHOTS_DIR);
    const jsonFiles = files
      .filter((name) => /^\d{4}-W\d{2}\.json$/.test(name))
      .sort()
      .reverse()
      .slice(0, weeks);

    const snapshots = await Promise.all(
      jsonFiles.map(async (name) => {
        try {
          const content = await fs.readFile(path.join(SNAPSHOTS_DIR, name), "utf8");
          return JSON.parse(content);
        } catch {
          return null;
        }
      })
    );

    return snapshots.filter(Boolean);
  } catch (error) {
    console.warn("Nao foi possivel carregar os snapshots:", error.message);
    return [];
  }
}

module.exports = {
  getCurrentWeekLabel,
  getSnapshotPath,
  saveSnapshot,
  loadSnapshots,
  safeAverage,
  buildTeamSummaries,
};
