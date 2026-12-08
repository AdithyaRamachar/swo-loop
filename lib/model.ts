import { acwrOf, callFor, ignoredCall, jumpFlags, readiness, weightOption, type Call, type CheckIn, type Flag, type SetT, type Tier } from "./engine";

export const COACH = "Coach Meera";
export const SWAPS = ["Leg Press", "Cable Row", "Glute Bridge", "Incline Dumbbell Press", "Walking, 20 min"];
export const REASONS = ["Technique", "Pain or niggle", "Client feedback", "Programme phase", "Call too cautious", "Call too aggressive"];

export interface Exercise { id: string; name: string; muscle: string; sets: number; recoveryHours: number; hoursSince: number; history: SetT[] }
export interface Override { sets: SetT[]; swap?: string; reason: string }
export interface Entry {
  exId: string; name: string; tier: Tier; target: SetT | null; planned: SetT[]; logged: SetT[];
  flags: Flag[]; pain?: string; byCoach: boolean; choice?: string;
}
export interface Change { exId: string; name: string; before: string; after: string; reason: string }
export interface Session {
  id: string; label: string; score: number | null; rag: string | null; rpe: number; minutes: number; entries: Entry[];
  status: "pending" | "approved" | "changed"; note?: string; changes?: Change[];
}
export interface Member {
  id: string; name: string; goal: string; story: string;
  ring: { sleep: string; hrv: number; rhr: number }; protein: string;
  checkIn: CheckIn | null; atl: number; ctl: number; sessionCount: number; missed: number;
  plan: Exercise[];
  draft: Record<string, SetT[]>; pain: Record<string, string>;
  overrides: Record<string, Override>; coachNote?: string; memberSwap?: Record<string, string>;
  sessions: Session[];
}
export interface State { members: Member[] }

const rep = (load: number, reps: number, n = 4): SetT[] => Array.from({ length: n }, () => ({ load, reps }));
const ex = (id: string, name: string, muscle: string, history: SetT[], hoursSince: number, sets = 3): Exercise =>
  ({ id, name, muscle, history, hoursSince, sets, recoveryHours: 48 });
const base = { draft: {}, pain: {}, overrides: {}, missed: 0 };

export function seed(): State {
  const members: Member[] = [
    { ...base, id: "rohan", name: "Rohan", goal: "Muscle gain", story: "Push, maintain and reduce",
      ring: { sleep: "7 h 40 m", hrv: 62, rhr: 54 }, protein: "128 g of 130 g", checkIn: { sleep: 8, energy: 8 },
      atl: 300, ctl: 300, sessionCount: 42,
      plan: [
        ex("curl", "Leg Curl", "hamstrings", rep(35, 8), 96),
        ex("bench", "Bench Press", "chest", [{ load: 60, reps: 8 }, { load: 60, reps: 7 }, { load: 57.5, reps: 8 }, { load: 57.5, reps: 8 }], 72),
        ex("pulldown", "Lat Pulldown", "back", [{ load: 50, reps: 10 }, { load: 47.5, reps: 10 }, { load: 47.5, reps: 10 }, { load: 45, reps: 10 }], 24),
      ], sessions: [] },
    { ...base, id: "ananya", name: "Ananya", goal: "Fat loss and strength", story: "Reduce and skip",
      ring: { sleep: "5 h 55 m", hrv: 41, rhr: 63 }, protein: "72 g of 100 g", checkIn: { sleep: 4, energy: 4 },
      atl: 280, ctl: 260, sessionCount: 25,
      plan: [
        ex("shrug", "Barbell Shrug", "traps", rep(40, 15), 96),
        ex("rdl", "Romanian Deadlift", "hamstrings", rep(45, 10), 22),
      ],
      sessions: [{ id: "a1", label: "Sunday", score: 63, rag: "AMBER", rpe: 8, minutes: 48, status: "pending",
        entries: [{ exId: "shrug", name: "Barbell Shrug", tier: "reduce", target: { load: 34, reps: 15 }, planned: rep(34, 15, 3),
          logged: rep(40, 15, 3), byCoach: false, flags: [{ kind: "ignored", level: "AMBER", text: "Lifted 40 kg against a reduced target of 34 kg" }] }] }] },
    { ...base, id: "vikram", name: "Vikram", goal: "Strength", story: "Low readiness and load spike",
      ring: { sleep: "4 h 50 m", hrv: 29, rhr: 71 }, protein: "110 g of 140 g", checkIn: { sleep: 4, energy: 3 },
      atl: 480, ctl: 280, sessionCount: 60,
      plan: [
        ex("squat", "Back Squat", "quads", rep(80, 6), 80),
        ex("deadlift", "Deadlift", "back", rep(110, 5), 30),
      ],
      sessions: [{ id: "v1", label: "Monday", score: 38, rag: "RED", rpe: 9, minutes: 75, status: "pending",
        entries: [{ exId: "squat", name: "Back Squat", tier: "reduce", target: { load: 60, reps: 6 }, planned: rep(60, 6, 3),
          logged: [{ load: 60, reps: 6 }, { load: 80, reps: 6 }, { load: 110, reps: 5 }], byCoach: false,
          pain: "Lower back felt sharp on the last set",
          flags: [{ kind: "weight", level: "RED", text: "110 kg × 5 is 34% above the recent estimated max" },
                  { kind: "pain", level: "RED", text: "Pain reported" }] }] }] },
    { ...base, id: "arjun", name: "Arjun", goal: "Getting back into routine", story: "Missed sessions",
      ring: { sleep: "7 h 05 m", hrv: 55, rhr: 58 }, protein: "Not logged for 6 days", checkIn: { sleep: 7, energy: 7 },
      atl: 60, ctl: 150, sessionCount: 18, missed: 3,
      plan: [ex("ohp", "Overhead Press", "shoulders", rep(32.5, 8), 336), ex("legpress", "Leg Press", "quads", rep(120, 10), 336)],
      sessions: [] },
    { ...base, id: "sneha", name: "Sneha", goal: "First coached month", story: "New exercise, no check-in",
      ring: { sleep: "Ring not worn", hrv: 0, rhr: 0 }, protein: "64 g of 90 g", checkIn: null,
      atl: 0, ctl: 0, sessionCount: 2,
      plan: [ex("goblet", "Goblet Squat", "quads", [], 999), ex("row", "Seated Cable Row", "back", [], 999)],
      sessions: [] },
  ];
  return { members };
}

export function readinessOf(m: Member) {
  return readiness(m.checkIn, m.atl, m.ctl, m.sessionCount);
}

export function engineCall(m: Member, e: Exercise): Call {
  return callFor({ rag: readinessOf(m)?.rag ?? null, hoursSince: e.hoursSince, recoveryHours: e.recoveryHours,
    history: e.history, acwr: acwrOf(m.atl, m.ctl) });
}

/** What the member is asked to do: the coach's override if there is one, else the engine's call. */
export function planFor(m: Member, e: Exercise) {
  const o = m.overrides[e.id];
  const swapped = o ? undefined : m.memberSwap?.[e.id];
  const call: Call = swapped
    ? { tier: "start", pct: 0, target: null, reason: `Swapped in for ${e.name}. No history here, so start light.` }
    : engineCall(m, e);
  const engineSets = call.target ? Array.from({ length: e.sets }, () => ({ ...call.target! })) : [];
  return { call, override: o, swapped, name: o?.swap ?? swapped ?? e.name, sets: o ? o.sets : engineSets, engineSets,
    tier: (o ? (o.sets.length ? "maintain" : "skip") : call.tier) as Tier };
}

/** Which progression the member took on a Push day. */
export function choiceMade(e: Exercise, logged: SetT[]): string {
  const last = e.history[0];
  const heavier = weightOption(e.history);
  if (heavier && logged.some((s) => s.load === heavier.load && s.reps >= heavier.reps)) return "Took the weight option";
  if (logged.some((s) => s.load === last.load && s.reps === last.reps + 1)) return "Took the rep option";
  return "Took neither option";
}

export function flagsFor(m: Member, e: Exercise, set: SetT): Flag[] {
  const p = planFor(m, e);
  const history = p.override?.swap || p.swapped ? [] : e.history;
  const target = p.override ? p.sets[0] ?? null : p.call.target;
  const tier = p.override ? (p.sets.length ? "reduce" : "skip") : p.call.tier;
  const ig = ignoredCall(set, tier as Tier, target);
  return [...jumpFlags(set, history), ...(ig ? [ig] : [])];
}

export function fmtSets(sets: SetT[]): string {
  if (!sets.length) return "Skip";
  const same = sets.every((s) => s.load === sets[0].load && s.reps === sets[0].reps);
  return same ? `${sets.length} × ${sets[0].reps} at ${sets[0].load} kg` : sets.map((s) => `${s.load}×${s.reps}`).join(", ");
}

export function submitSession(m: Member, rpe: number, minutes: number): Member {
  const r = readinessOf(m);
  const entries: Entry[] = m.plan.flatMap((e) => {
    const logged = m.draft[e.id] ?? [];
    const pain = m.pain[e.id];
    if (!logged.length && pain === undefined) return [];
    const p = planFor(m, e);
    const flags = logged.flatMap((s) => flagsFor(m, e, s));
    // keep the most severe flag of each kind
    const byKind = new Map<string, Flag>();
    for (const f of flags) if (!byKind.has(f.kind) || f.level === "RED") byKind.set(f.kind, f);
    if (pain !== undefined) byKind.set("pain", { kind: "pain", level: "RED", text: "Pain reported" });
    return [{ exId: e.id, name: p.name, tier: p.tier, target: p.sets[0] ?? null, planned: p.sets, logged,
      flags: [...byKind.values()], pain, byCoach: !!p.override,
      choice: p.swapped ? `Swapped from ${e.name}` : !p.override && p.tier === "push" && logged.length ? choiceMade(e, logged) : undefined }];
  });
  const load = rpe * minutes;
  const plan = m.plan.map((e) => {
    const logged = m.draft[e.id] ?? [];
    const p = planFor(m, e);
    // Only normal sets move the baseline. Left out: swapped exercises, painful ones, lighter "Reduce" days
    // (so deloads don't compound) and sets flagged as a big jump (so a risky lift never becomes the target).
    const usable = p.override?.swap || p.swapped || m.pain[e.id] !== undefined || (!p.override && p.call.tier === "reduce")
      ? [] : logged.filter((s) => !jumpFlags(s, e.history).length);
    if (!usable.length) return { ...e, hoursSince: logged.length ? 72 : e.hoursSince + 72 };
    const top = usable.reduce((a, b) => (b.load > a.load || (b.load === a.load && b.reps > a.reps) ? b : a));
    return { ...e, hoursSince: 72, history: [top, ...e.history].slice(0, 8) };
  });
  const session: Session = { id: `${m.id}-${Date.now()}`, label: "Today", score: r?.score ?? null, rag: r?.rag ?? null,
    rpe, minutes, entries, status: "pending" };
  return { ...m, plan, draft: {}, pain: {}, overrides: {}, memberSwap: {}, coachNote: undefined, missed: 0,
    atl: m.atl ? 0.25 * load + 0.75 * m.atl : load * 0.25, ctl: m.ctl ? 0.069 * load + 0.931 * m.ctl : load * 0.069,
    sessionCount: m.sessionCount + 1, sessions: [session, ...m.sessions] };
}

/** Coach approves (no edits) or sends changes. Marks the oldest pending sessions as reviewed. */
export function review(m: Member, edits: Record<string, Override>, note: string): Member {
  const changes: Change[] = Object.entries(edits).map(([exId, o]) => {
    const e = m.plan.find((x) => x.id === exId)!;
    const p = planFor(m, e);
    return { exId, name: e.name, before: `${p.name}: ${fmtSets(p.sets)}`, after: `${o.swap ?? e.name}: ${fmtSets(o.sets)}`, reason: o.reason };
  });
  const status = changes.length ? "changed" : "approved";
  const sessions = m.sessions.map((s) => (s.status === "pending" ? { ...s, status: status as Session["status"], note, changes } : s));
  return { ...m, sessions, overrides: { ...m.overrides, ...edits }, coachNote: note || (changes.length ? "I've updated your next session." : "Looks good. Follow the targets.") };
}

export function queueInfo(m: Member) {
  const pending = m.sessions.filter((s) => s.status === "pending");
  const flags = pending.flatMap((s) => s.entries.flatMap((e) => e.flags));
  const r = readinessOf(m);
  const tags: { text: string; level: "RED" | "AMBER" | "OK" }[] = [];
  let priority = 0;
  const add = (p: number, text: string, level: "RED" | "AMBER" | "OK") => { priority += p; tags.push({ text, level }); };
  if (flags.some((f) => f.kind === "pain") || Object.keys(m.pain).length) add(100, "Pain", "RED");
  if (r?.loadOutOfRange) add(40, r.acwr! > 1.5 ? "Load spike" : "Load drop", "RED");
  else if (r?.rag === "RED") add(30, "Low readiness", "RED");
  const jump = flags.filter((f) => f.kind === "weight" || f.kind === "reps");
  if (jump.length) add(25, "Big jump", jump.some((f) => f.level === "RED") ? "RED" : "AMBER");
  if (flags.some((f) => f.kind === "ignored")) add(15, "Went past call", "AMBER");
  if (m.missed >= 2) add(35, `${m.missed} sessions missed`, "AMBER");
  if (!m.plan.some((e) => e.history.length)) add(10, "Needs starting weights", "AMBER");
  if (pending.length) add(5, "Pending review", "OK");
  return { pending, priority, tags };
}
