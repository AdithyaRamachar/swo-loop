"use client";
import { useState } from "react";
import { e1rm, STAGNATION_SESSIONS, weightOption, type Flag, type SetT, type Tier } from "@/lib/engine";
import { COACH, flagsFor, fmtSets, planFor, readinessOf, SWAPS, type Exercise, type Member } from "@/lib/model";
import { useStore } from "@/lib/store";
import { Icon } from "./ui";

type Plan = ReturnType<typeof planFor>;
type Draft = { load?: string; reps?: string };

const BANNER: Record<Tier, { title: string; short: string; icon: "up" | "equal" | "down" | "skip" | "start" }> = {
  push: { title: "Optimal day to progress", short: "Push", icon: "up" },
  maintain: { title: "Good to train", short: "Good to train", icon: "equal" },
  reduce: { title: "Consider easing off", short: "Ease off", icon: "down" },
  skip: { title: "Still recovering", short: "Still recovering", icon: "skip" },
  start: { title: "First time on this exercise", short: "Start light", icon: "start" },
};

function Banner({ p, e, collapsed, onTry, children }: { p: Plan; e: Exercise; collapsed: boolean; onTry: (s: SetT) => void; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const tone = p.override ? "coach" : p.tier;
  const meta = BANNER[p.tier];
  const title = p.override ? `${COACH}'s target` : meta.title;
  if (collapsed && !open) {
    return <button className={`rec-pill rec-${tone}`} onClick={() => setOpen(true)} aria-expanded={false}>
      <Icon name={p.override ? "check" : meta.icon} size={12} />{p.override ? title : meta.short}<span>Show</span>
    </button>;
  }
  const heavier = weightOption(e.history);
  const pills: SetT[] = p.override ? p.sets.slice(0, 1)
    : p.tier === "push" ? [p.call.target!, ...(heavier ? [heavier] : [])]
    : p.tier === "reduce" ? [p.call.target!] : [];
  return (
    <div className={`rec rec-${tone}`}>
      <header>
        <h4><Icon name={p.override ? "check" : meta.icon} size={14} />{title}</h4>
        {collapsed && <button className="link" onClick={() => setOpen(false)}>Hide</button>}
      </header>
      {p.override
        ? <p>Was <s>{fmtSets(p.engineSets)}</s>, now <b>{fmtSets(p.sets)}</b>. Reason: {p.override.reason}.</p>
        : <p>{p.call.reason}</p>}
      {pills.length > 0 && <div className="pills">{pills.map((s) => (
        <button key={`${s.load}x${s.reps}`} className="try" onClick={() => onTry(s)}>Try {s.load}kg × {s.reps} reps</button>
      ))}</div>}
      {children}
    </div>
  );
}

function zoneFor(m: Member, p: Plan, flags: Flag[]) {
  const jumps = flags.filter((f) => f.kind === "weight" || f.kind === "reps");
  const rag = readinessOf(m)?.rag;
  if (jumps.some((f) => f.level === "RED")) return { tone: "RED", text: "High risk. Lower the next set." };
  if (jumps.length) return { tone: "AMBER", text: "Caution zone. This is a big jump for you." };
  if (flags.some((f) => f.kind === "ignored")) return { tone: "AMBER", text: p.tier === "skip" ? "Marked to skip today. Keep it light." : "Above today's target." };
  if (!p.override && p.tier === "reduce") return { tone: "AMBER", text: "On target for a lighter day." };
  if (!p.override && p.tier === "start") return { tone: "INFO", text: "Logged. Building your baseline." };
  if (rag === "GREEN") return { tone: "GREEN", text: "Optimal zone. Go for it." };
  if (!rag) return { tone: "INFO", text: "Logged. Check in to see your zone." };
  return { tone: "AMBER", text: "On target. Readiness is below par, so don't add more." };
}

function WhySheet({ m, e, p, logged, onClose }: { m: Member; e: Exercise; p: Plan; logged: SetT[]; onClose: () => void }) {
  const r = readinessOf(m);
  const recent = p.override?.swap || p.swapped ? [] : e.history.slice(0, STAGNATION_SESSIONS);
  const avg = recent.length ? recent.reduce((a, s) => a + e1rm(s.load, s.reps), 0) / recent.length : 0;
  const flagged = logged.map((s) => ({ s, flags: flagsFor(m, e, s).filter((f) => f.kind !== "ignored") })).filter((x) => x.flags.length);
  const worst = flagged.sort((a, b) => e1rm(b.s.load, b.s.reps) - e1rm(a.s.load, a.s.reps))[0];
  return (
    <div className="sheet-back" onClick={onClose} onKeyDown={(ev) => ev.key === "Escape" && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Why this call?" onClick={(ev) => ev.stopPropagation()}>
        <h3>Why this call?</h3>
        <dl className="stats three">
          <div><dt>Readiness</dt><dd>{r ? `${r.score}/100` : "–"}</dd></div>
          <div><dt>Sleep</dt><dd>{m.checkIn ? `${m.checkIn.sleep}/10` : "–"}</dd></div>
          <div><dt>Energy</dt><dd>{m.checkIn ? `${m.checkIn.energy}/10` : "–"}</dd></div>
        </dl>
        <dl className="stats"><div><dt>Training load ratio (safe band 0.8 to 1.3)</dt><dd>{r && !r.bootstrap && r.acwr ? r.acwr.toFixed(2) : "Needs 7 sessions"}</dd></div></dl>
        <p>{p.override ? `${COACH} set this target. Reason: ${p.override.reason}.` : p.call.reason}</p>
        {worst && (
          <div className="warnbox AMBER">
            <b>{worst.flags.some((f) => f.kind === "weight") ? "Weight jump" : "Rep jump"}</b>
            <p>You entered {worst.s.load}kg × {worst.s.reps} reps (est. 1RM {e1rm(worst.s.load, worst.s.reps).toFixed(1)}kg). Your recent average est. 1RM is {avg.toFixed(1)}kg.</p>
            <ul>{worst.flags.map((f) => <li key={f.kind}>{f.text}</li>)}</ul>
          </div>
        )}
        <button className="btn wide" autoFocus onClick={onClose}>Got it</button>
      </div>
    </div>
  );
}

export function ExerciseCard({ m, e }: { m: Member; e: Exercise }) {
  const { update } = useStore();
  const p = planFor(m, e);
  const logged = m.draft[e.id] ?? [];
  const last = p.override?.swap || p.swapped ? undefined : e.history[0];
  const [pending, setPending] = useState<Draft[]>([]);
  const [count, setCount] = useState(0); // 0 = follow the plan
  const [warn, setWarn] = useState<{ set: SetT; flags: Flag[] } | null>(null);
  const [anyway, setAnyway] = useState(false);
  const [why, setWhy] = useState(false);
  const skipped = p.tier === "skip" && !anyway && !logged.length;
  const pain = m.pain[e.id];
  const total = Math.max(logged.length, count || p.sets.length || Math.max(1, logged.length + 1));

  const suggestion = (i: number): SetT | undefined => p.sets[i] ?? p.sets[p.sets.length - 1];
  const valueOf = (i: number, k: "load" | "reps") => pending[i - logged.length]?.[k] ?? "";
  const edit = (i: number, k: "load" | "reps", v: string) => {
    setWarn(null);
    setPending((all) => {
      const next = [...all];
      const at = i - logged.length;
      next[at] = { ...next[at], [k]: v };
      return next;
    });
  };
  const setDraft = (sets: SetT[]) => update(m.id, (x) => ({ ...x, draft: { ...x.draft, [e.id]: sets } }));
  const commit = (set: SetT) => {
    setDraft([...logged, set]);
    setPending((all) => all.slice(1));
    setWarn(null);
  };
  const tick = (i: number) => {
    const s = suggestion(i);
    const load = valueOf(i, "load") || (s ? String(s.load) : "");
    const reps = valueOf(i, "reps") || (s ? String(s.reps) : "");
    if (load === "" || !(Number(load) >= 0) || !(Number(reps) >= 1)) return;
    const set = { load: Number(load), reps: Math.round(Number(reps)) };
    const flags = flagsFor(m, e, set);
    if (flags.length) setWarn({ set, flags }); else commit(set);
  };
  const untick = (i: number) => {
    setWarn(null);
    setPending((all) => [{ load: String(logged[i].load), reps: String(logged[i].reps) }, ...all]);
    setDraft(logged.filter((_, j) => j !== i));
  };
  const remove = (i: number) => {
    setWarn(null);
    if (i < logged.length) setDraft(logged.filter((_, j) => j !== i));
    else setPending((all) => all.filter((_, j) => j !== i - logged.length));
    setCount(Math.max(logged.length + (i < logged.length ? -1 : 0), total - 1) || 1);
  };
  const fill = (s: SetT) => {
    setWarn(null);
    setPending(Array.from({ length: Math.max(1, total - logged.length) }, () => ({ load: String(s.load), reps: String(s.reps) })));
  };

  const flags = logged.flatMap((s) => flagsFor(m, e, s));
  const zone = logged.length ? zoneFor(m, p, flags) : null;

  return (
    <section className="card exercise" data-ex={e.id}>
      <header>
        <h3>{p.name}</h3>
        <span className="muted small">{last ? `Last: ${last.load}kg × ${last.reps}` : "No history yet"}</span>
      </header>
      <Banner p={p} e={e} collapsed={logged.length > 0} onTry={fill}>
        {skipped && (
          <div className="swaprow">
            <select aria-label={`Swap ${e.name}`} value="" onChange={(ev) => {
              const name = ev.target.value;
              setPending([]); setCount(0);
              update(m.id, (x) => ({ ...x, memberSwap: { ...x.memberSwap, [e.id]: name } }));
            }}>
              <option value="" disabled>Swap exercise</option>
              {SWAPS.filter((x) => x !== e.name).map((x) => <option key={x}>{x}</option>)}
            </select>
            <button className="link" onClick={() => setAnyway(true)}>Log it anyway (your coach will see)</button>
          </div>
        )}
      </Banner>
      {p.swapped && !logged.length && (
        <button className="link" onClick={() => { setPending([]); setCount(0); update(m.id, (x) => { const { [e.id]: _, ...rest } = x.memberSwap ?? {}; return { ...x, memberSwap: rest }; }); }}>Undo swap</button>
      )}

      {!skipped && (
        <>
          <div className="sets">
            <div className="setrow head"><span>Set</span><span>Weight (kg)</span><span>Reps</span><span /><span /></div>
            {Array.from({ length: total }, (_, i) => {
              const done = logged[i];
              const s = suggestion(i);
              return (
                <div className={`setrow${done ? " done" : ""}`} key={i}>
                  <span>{i + 1}</span>
                  <input type="number" inputMode="decimal" min={0} step={0.5} aria-label={`${p.name} set ${i + 1} weight`} readOnly={!!done}
                    placeholder={s ? String(s.load) : "kg"} value={done ? done.load : valueOf(i, "load")} onChange={(ev) => edit(i, "load", ev.target.value)} />
                  <input type="number" inputMode="numeric" min={1} step={1} aria-label={`${p.name} set ${i + 1} reps`} readOnly={!!done}
                    placeholder={s ? String(s.reps) : "reps"} value={done ? done.reps : valueOf(i, "reps")} onChange={(ev) => edit(i, "reps", ev.target.value)} />
                  <button className="tick" aria-pressed={!!done} disabled={i > logged.length}
                    aria-label={done ? `Edit set ${i + 1}` : `Log set ${i + 1}`} onClick={() => (done ? untick(i) : tick(i))}><Icon name="check" size={20} /></button>
                  <button className="drop" aria-label={`Delete set ${i + 1}`} disabled={total === 1 && !done} onClick={() => remove(i)}>×</button>
                </div>
              );
            })}
          </div>
          <button className="link" onClick={() => setCount(total + 1)}>+ Add set</button>
        </>
      )}

      {warn && (
        <div className={`warnbox ${warn.flags.some((f) => f.level === "RED") ? "RED" : "AMBER"}`} role="alert">
          <b><Icon name="warn" /> Check this set before saving</b>
          <ul>{warn.flags.map((f) => <li key={f.kind}>{f.text}</li>)}</ul>
          <button className="btn" onClick={() => setWarn(null)}>Adjust set</button>
          <button className="btn ghost" onClick={() => commit(warn.set)}>Keep and log</button>
        </div>
      )}

      {zone && (
        <div className={`zone zone-${zone.tone}`} role="status">
          <b>{zone.text}</b>
          <div>
            <span>{p.sets[0] ? `Recommended: ${p.sets[0].load}kg × ${p.sets[0].reps}` : p.tier === "skip" ? "Recommended: skip" : "Building baseline"}</span>
            <button className="link" onClick={() => setWhy(true)}>Why?</button>
          </div>
        </div>
      )}
      {why && <WhySheet m={m} e={e} p={p} logged={logged} onClose={() => setWhy(false)} />}

      {pain === undefined ? (
        <button className="link pain-link" onClick={() => update(m.id, (x) => ({ ...x, pain: { ...x.pain, [e.id]: "" } }))}>Report pain</button>
      ) : (
        <div className="warnbox RED">
          <b>Stop this exercise. {COACH} will see this as urgent.</b>
          <p>If pain is severe or does not settle, see a doctor.</p>
          <input className="text" aria-label="Where does it hurt?" placeholder="Where does it hurt?" value={pain}
            onChange={(ev) => update(m.id, (x) => ({ ...x, pain: { ...x.pain, [e.id]: ev.target.value } }))} />
          <button className="link" onClick={() => update(m.id, (x) => { const { [e.id]: _, ...rest } = x.pain; return { ...x, pain: rest }; })}>Undo report</button>
        </div>
      )}
    </section>
  );
}
