"use client";
import { useState } from "react";
import type { SetT } from "@/lib/engine";
import { COACH, fmtSets, planFor, queueInfo, readinessOf, REASONS, review, SWAPS, type Member, type Override } from "@/lib/model";
import { useStore } from "@/lib/store";
import { NumberField, Tag, TierBadge } from "./ui";

function Editor({ m }: { m: Member }) {
  const { update } = useStore();
  const [edits, setEdits] = useState<Record<string, { sets: SetT[]; swap?: string; reason: string }>>({});
  const [note, setNote] = useState("");
  const [sent, setSent] = useState("");
  const { pending } = queueInfo(m);
  const hasPain = pending.some((s) => s.entries.some((e) => e.pain !== undefined));
  const changed = Object.keys(edits);
  const missingReason = changed.some((id) => !edits[id].reason);
  const missingPainNote = hasPain && !note.trim();
  const nothingToDo = !pending.length && !changed.length && !note.trim();

  const edit = (id: string, patch: Partial<Override>) => {
    setSent("");
    setEdits((all) => {
      const p = planFor(m, m.plan.find((e) => e.id === id)!);
      const cur = all[id] ?? { sets: p.sets.map((s) => ({ ...s })), swap: p.override?.swap, reason: "" };
      return { ...all, [id]: { ...cur, ...patch } };
    });
  };
  const send = () => {
    update(m.id, (x) => review(x, edits as Record<string, Override>, note.trim()));
    setSent(changed.length ? "Changes sent to " + m.name : pending.length ? "Session approved" : "Note sent to " + m.name);
    setEdits({}); setNote("");
  };

  return (
    <section className="card editor">
      <h3>Next session for {m.name}</h3>
      {m.plan.map((e) => {
        const p = planFor(m, e);
        const d = edits[e.id];
        const sets = d?.sets ?? p.sets;
        const swap = d ? d.swap : p.override?.swap;
        const patchSet = (i: number, k: keyof SetT, v: number | "") => edit(e.id, { sets: sets.map((s, j) => (j === i ? { ...s, [k]: v === "" ? 0 : v } : s)) });
        return (
          <div className="editrow" key={e.id} data-edit={e.id}>
            <header>
              <b>{swap ?? e.name}</b>
              {p.override ? <Tag level="OK">Your target</Tag> : <TierBadge tier={p.call.tier} pct={p.call.pct} />}
            </header>
            <p className="muted">{p.override ? `Engine suggested ${fmtSets(p.engineSets)}` : p.call.reason}</p>
            <div className="setlist">
              {sets.map((s, i) => (
                <div className="entry" key={i}>
                  <span className="setno">Set {i + 1}</span>
                  <NumberField label={`${e.name} set ${i + 1} weight`} step={0.5} value={s.load} onChange={(v) => patchSet(i, "load", v)} /><span>kg ×</span>
                  <NumberField label={`${e.name} set ${i + 1} reps`} step={1} value={s.reps} onChange={(v) => patchSet(i, "reps", v)} />
                  <button className="link" onClick={() => edit(e.id, { sets: sets.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
              {!sets.length && <p className="muted">{p.call.tier === "start" ? "No starting weight yet. Add a set." : "Skipped: no sets planned."}</p>}
            </div>
            <div className="editactions">
              <button className="link" onClick={() => edit(e.id, { sets: [...sets, sets[sets.length - 1] ? { ...sets[sets.length - 1] } : { load: e.history[0]?.load ?? 10, reps: e.history[0]?.reps ?? 10 }] })}>Add set</button>
              <select aria-label={`Swap ${e.name}`} value={swap ?? ""} onChange={(ev) => edit(e.id, { swap: ev.target.value || undefined })}>
                <option value="">Keep {e.name}</option>
                {SWAPS.map((x) => <option key={x} value={x}>Swap to {x}</option>)}
              </select>
              {d && <button className="link" onClick={() => setEdits(({ [e.id]: _, ...rest }) => rest)}>Undo changes</button>}
            </div>
            {d && (
              <div className="reasons" role="group" aria-label="Reason for change">
                <span>Reason:</span>
                {REASONS.map((r) => <button key={r} className="chip" aria-pressed={d.reason === r} onClick={() => edit(e.id, { reason: r })}>{r}</button>)}
              </div>
            )}
          </div>
        );
      })}
      <textarea className="text" aria-label="Note to client" placeholder={hasPain ? "Required: respond to the pain report" : "Note to client (optional)"} value={note} onChange={(e) => { setNote(e.target.value); setSent(""); }} />
      <button className="btn wide" disabled={missingReason || missingPainNote || nothingToDo} onClick={send}>
        {changed.length ? "Send changes" : pending.length ? "Approve" : "Send note"}
      </button>
      {missingReason && <p className="muted">Pick a reason for each change.</p>}
      {missingPainNote && <p className="muted">Write a note about the reported pain first.</p>}
      {sent && <p className="ok" role="status">{sent}</p>}
    </section>
  );
}

function ClientReview({ m }: { m: Member }) {
  const r = readinessOf(m);
  const { pending } = queueInfo(m);
  const done = m.sessions.filter((s) => s.status !== "pending");
  return (
    <div className="review">
      <section className="card">
        <header><h3>{m.name}</h3><span className="muted">{m.goal}</span></header>
        <dl className="stats">
          <div><dt>Readiness</dt><dd className={r?.rag}>{r ? r.score : "No check-in"}</dd></div>
          <div><dt>Load ratio</dt><dd>{r && !r.bootstrap && r.acwr ? r.acwr.toFixed(2) : "Too early"}</dd></div>
          <div><dt>Sleep (ring)</dt><dd>{m.ring.sleep}</dd></div>
          <div><dt>Protein yesterday</dt><dd>{m.protein}</dd></div>
        </dl>
        {m.missed >= 2 && <Tag level="AMBER">Drop-off risk: {m.missed} sessions missed. Follow up.</Tag>}
        {Object.entries(m.pain).map(([id, t]) => <Tag key={id} level="RED">Pain now, {m.plan.find((e) => e.id === id)?.name}: {t || "no detail yet"}</Tag>)}
        {Object.values(m.draft).some((d) => d.length) && <p className="muted">Session in progress: {Object.values(m.draft).flat().length} set(s) logged.</p>}
      </section>
      {pending.map((s) => (
        <section className="card" key={s.id}>
          <header><h3>{s.label}&apos;s session</h3><span className="muted">Readiness {s.score ?? "–"}, effort {s.rpe}/10, {s.minutes} min</span></header>
          {s.entries.map((e) => (
            <div className="result" key={e.exId}>
              <header><b>{e.name}</b>{e.byCoach ? <Tag level="OK">Your target</Tag> : <TierBadge tier={e.tier} />}</header>
              <table>
                <thead><tr><th>Set</th><th>Target</th><th>Actual</th></tr></thead>
                <tbody>
                  {Array.from({ length: Math.max(e.planned.length, e.logged.length) }, (_, i) => {
                    const t = e.planned[i], a = e.logged[i];
                    const over = a && (!t || a.load > t.load || a.reps > t.reps);
                    return <tr key={i}><td>{i + 1}</td><td>{t ? `${t.load} × ${t.reps}` : "–"}</td><td className={over ? "over" : ""}>{a ? `${a.load} × ${a.reps}` : "Not done"}</td></tr>;
                  })}
                </tbody>
              </table>
              {e.choice && <p className="muted">{e.choice}</p>}
              {e.flags.map((f) => <Tag key={f.kind} level={f.level}>{f.text}</Tag>)}
              {e.pain && <p><b>Client says:</b> {e.pain}</p>}
            </div>
          ))}
        </section>
      ))}
      <Editor key={`${m.id}-${m.sessions[0]?.id ?? "none"}`} m={m} />
      {done.length > 0 && (
        <section className="card">
          <h3>Reviewed</h3>
          {done.map((s) => (
            <div className="result" key={s.id}>
              <header><b>{s.label}</b><Tag level="OK">{s.status === "approved" ? "Approved" : "Changed"}</Tag></header>
              <p className="muted">{s.entries.map((e) => `${e.name}: ${e.logged.length ? fmtSets(e.logged) : "not done"}`).join("; ")}</p>
              {s.changes?.map((c) => <p key={c.exId}>{c.after} ({c.reason})</p>)}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export function CoachApp({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const { state } = useStore();
  const queue = state.members.map((m) => ({ m, ...queueInfo(m) })).sort((a, b) => b.priority - a.priority);
  const m = state.members.find((x) => x.id === selected)!;
  return (
    <div className="coach">
      <div className="appbar"><h2>{COACH}</h2><span>{queue.filter((q) => q.pending.length).length} to review</span></div>
      <div className="coach-body">
        <aside aria-label="Triage queue">
          <h3>Needs attention</h3>
          {queue.map((q) => (
            <button key={q.m.id} className="queue-item" aria-current={q.m.id === selected} onClick={() => onSelect(q.m.id)}>
              <b>{q.m.name}</b>
              <span className="tags">{q.tags.length ? q.tags.map((t) => <Tag key={t.text} level={t.level}>{t.text}</Tag>) : <span className="muted">On track</span>}</span>
            </button>
          ))}
        </aside>
        <ClientReview key={m.id} m={m} />
      </div>
    </div>
  );
}
