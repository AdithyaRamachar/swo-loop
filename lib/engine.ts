// Decision rules, ported from Training Validator Pro (preSetRecommendation, scienceChecks, science-engine).
export type RAG = "GREEN" | "AMBER" | "RED";
export type Tier = "push" | "maintain" | "reduce" | "skip" | "start";
export interface SetT { load: number; reps: number }
export interface CheckIn { sleep: number; energy: number } // 1-10, higher is better

export const STAGNATION_SESSIONS = 4;

export function acwrOf(atl: number, ctl: number): number | null {
  return ctl > 0 ? atl / ctl : null;
}

export function readiness(check: CheckIn | null, atl: number, ctl: number, sessions: number) {
  if (!check) return null;
  const acwr = acwrOf(atl, ctl);
  const hooper = ((check.sleep + check.energy) / 2) * 10;
  const bootstrap = sessions < 7;
  let score = hooper;
  if (!bootstrap) {
    const acwrScore = acwr === null ? 50
      : acwr >= 0.8 && acwr <= 1.3 ? 100
      : (acwr >= 0.6 && acwr < 0.8) || (acwr > 1.3 && acwr <= 1.5) ? 60 : 0;
    const tsb = Math.max(-50, Math.min(50, ctl - atl));
    score = 0.45 * acwrScore + 0.35 * hooper + 0.2 * (100 - (50 - tsb));
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  let rag: RAG = score >= 70 ? "GREEN" : score >= 45 ? "AMBER" : "RED";
  const loadOutOfRange = !bootstrap && acwr !== null && (acwr > 1.5 || acwr < 0.6);
  if (loadOutOfRange) rag = "RED";
  return { score, rag, acwr, bootstrap, loadOutOfRange };
}

export interface Call { tier: Tier; pct: number; target: SetT | null; reason: string }

export function callFor(o: {
  rag: RAG | null; hoursSince: number; recoveryHours: number; history: SetT[]; acwr: number | null;
}): Call {
  const { rag, hoursSince, recoveryHours, history, acwr } = o;
  const last = history[0];
  const mood = rag === "GREEN" ? "strong" : rag === "AMBER" ? "moderate" : rag === "RED" ? "low" : "unknown (no check-in)";
  if (!last) {
    return { tier: "start", pct: 0, target: null, reason: `No history for this exercise. Start light and leave 3 reps in reserve. Readiness is ${mood}.` };
  }
  const recovering = hoursSince < recoveryHours;
  const hrs = `${Math.round(hoursSince)} h since this muscle was trained, usual recovery ${recoveryHours} h`;
  const recent = history.slice(0, STAGNATION_SESSIONS);
  const stagnant = recent.length === STAGNATION_SESSIONS && recent.every((s) => s.load === last.load && s.reps === last.reps);

  if (recovering && rag !== "GREEN") {
    return { tier: "skip", pct: 100, target: null, reason: `${hrs}, and today's readiness is ${mood}.` };
  }
  if (recovering || rag === "AMBER" || rag === "RED") {
    const pct = rag === "RED" ? 25 : 15;
    const load = Math.round(last.load * (1 - pct / 100) * 2) / 2;
    return { tier: "reduce", pct, target: { load, reps: last.reps },
      reason: recovering ? `${hrs}. Readiness is strong, but this muscle may still benefit from a lighter load.` : `This muscle is fully recovered, but today's readiness is ${mood}. A lighter session here may be wise.` };
  }
  if (rag === "GREEN" && stagnant && !(acwr !== null && acwr > 1.3)) {
    return { tier: "push", pct: 0, target: { load: last.load, reps: last.reps + 1 },
      reason: `Fully recovered, readiness strong, and steady for ${STAGNATION_SESSIONS} sessions. Good time to push.` };
  }
  return { tier: "maintain", pct: 0, target: { ...last },
    reason: rag === null ? "Muscle has recovered. Check in to get a sharper target." : "This muscle is recovered and readiness is solid today. Train at your usual level." };
}

export function e1rm(load: number, reps: number): number {
  if (!(load > 0) || !(reps > 0)) return 0;
  return reps > 15 ? load : load * (1 + reps / 30);
}

export interface Flag { kind: "weight" | "reps" | "ignored" | "pain"; level: "AMBER" | "RED"; text: string }

export function jumpFlags(set: SetT, history: SetT[]): Flag[] {
  const recent = history.slice(0, STAGNATION_SESSIONS);
  if (!recent.length) return [];
  const flags: Flag[] = [];
  const avg1 = recent.reduce((a, s) => a + e1rm(s.load, s.reps), 0) / recent.length;
  const avgR = recent.reduce((a, s) => a + s.reps, 0) / recent.length;
  const w = avg1 > 0 ? e1rm(set.load, set.reps) / avg1 : 1;
  const r = avgR > 0 ? set.reps / avgR : 1;
  if (w > 1.15) flags.push({ kind: "weight", level: w > 1.3 ? "RED" : "AMBER",
    text: `${set.load} kg × ${set.reps} is ${Math.round((w - 1) * 100)}% above the recent estimated max` });
  if (r > 1.3) flags.push({ kind: "reps", level: r > 1.6 ? "RED" : "AMBER",
    text: `${set.reps} reps is ${Math.round((r - 1) * 100)}% above the recent average` });
  return flags;
}

export function ignoredCall(set: SetT, tier: Tier, target: SetT | null): Flag | null {
  if (tier === "skip") return { kind: "ignored", level: "AMBER", text: "Trained an exercise marked Skip" };
  if (tier === "reduce" && target && set.load > target.load)
    return { kind: "ignored", level: "AMBER", text: `Lifted ${set.load} kg against a reduced target of ${target.load} kg` };
  return null;
}

/** The heavier progression option, offered only if it doesn't itself trip the weight-jump flag. */
export function weightOption(history: SetT[]): SetT | null {
  const last = history[0];
  if (!last) return null;
  const set = { load: last.load + 2.5, reps: last.reps };
  return jumpFlags(set, history).some((f) => f.kind === "weight") ? null : set;
}
