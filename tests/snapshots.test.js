const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

const {
  getCurrentWeekLabel,
  getSnapshotPath,
  safeAverage,
  buildTeamSummaries,
} = require("../src/server/domain/snapshots");

test("snapshots: getCurrentWeekLabel gera formato YYYY-WXX válido", () => {
  const label = getCurrentWeekLabel();
  assert.match(label, /^\d{4}-W\d{2}$/);
});

test("snapshots: safeAverage calcula média e lida com vazios", () => {
  assert.equal(safeAverage([10, 20, 30]), 20);
  assert.equal(safeAverage([1, 2, null, undefined, NaN]), 1.5);
  assert.equal(safeAverage([]), null);
  assert.equal(safeAverage([null, NaN]), null);
});

test("snapshots: buildTeamSummaries resume métricas da equipe corretamente", () => {
  const mockAthletesPayload = {
    categories: ["BASQUETE SUB17"],
    athletes: [
      {
        category: "BASQUETE SUB17",
        isActive: true,
        latest: {
          loadScore: 3.5,
          muscleScore: 2.8,
          painLevel: 4,
          fatigueScore: 3,
        },
        status: { id: "normal" },
      },
      {
        category: "BASQUETE SUB17",
        isActive: true,
        latest: {
          loadScore: 4.5,
          muscleScore: 1.8,
          painLevel: 7,
          fatigueScore: 4,
        },
        status: { id: "critical" },
      },
    ],
  };

  const mockAttendancePayload = {
    items: [
      {
        teamName: "BASQUETE SUB17",
        modalityId: "basquete",
        weeklyPresent: 8,
        weeklySessions: 10,
      },
    ],
  };

  const summaries = buildTeamSummaries(mockAthletesPayload, mockAttendancePayload);
  assert.equal(summaries.length, 1);
  const team = summaries[0];
  assert.equal(team.teamName, "BASQUETE SUB17");
  assert.equal(team.athleteCount, 2);
  assert.equal(team.avgHooper, 4); // (3.5 + 4.5)/2
  assert.equal(team.avgPain, 5.5); // (4 + 7)/2
  assert.equal(team.attentionCount, 1); // 1 critical
  assert.equal(team.attendanceRate, 80); // 8/10 = 80%
});
