"use client";
import { useState } from "react";
import { COACH, fmtSets, readinessOf, submitSession, type Member, type Session } from "@/lib/model";
import { ExerciseCard } from "./ExerciseCard";
import { useStore } from "@/lib/store";
import { Tag } from "./ui";

type Tab = "today" | "feedback" | "history";

function ReadinessCard({ m }: { m: Member }) {
  const { update } = useStore();
  const [why, setWhy] = useState(false);
  const r = readinessOf(m);
  const set = (k: "sleep" | "energy", v: number) =>
    update(m.id, (x) => ({ ...x, checkIn: { sleep: x.checkIn?.sleep ?? 6, energy: x.checkIn?.energy ?? 6, [k]: v } }));
  const headline = !r ? "Check in to get today's call" : r.rag === "GREEN" ? "Full session" : r.rag === "AMBER" ? "Train lighter" : "Recovery day: keep it easy";
  return (
    <section className="card hero">
      <div className="hero-top">
        <div className={`dial ${r?.rag ?? "NONE"}`} aria-label="Readiness score">{r ? r.score : "?"}</div>
        <div>
          <h3>{headline}</h3>
          <p className="muted">Ring: {m.ring.sleep}{m.ring.hrv ? `, HRV ${m.ring.hrv} ms, resting HR ${m.ring.rhr}` : ""} (simulated)</p>
        </div>
      </div>
      {(["sleep", "energy"] as const).map((k) => (
        <label key={k} className="slider">
          <span>{k === "sleep" ? "Sleep quality" : "Energy"}</span>
          <input type="range" min={1} max={10} value={m.checkIn?.[k] ?? 6} onChange={(e) => set(k, Number(e.target.value))} />
          <b>{m.checkIn ? m.checkIn[k] : "–"}</b>
        </label>
      ))}
      {!m.checkIn && <button className="btn ghost" onClick={() => set("sleep", 6)}>Check in</button>}
      <button className="link" onClick={() => setWhy(!why)} aria-expanded={why}>Why this score?</button>
      {why && (
        <p className="explain">
          {!r ? "No check-in yet, so there is no score." : r.bootstrap
            ? "Fewer than 7 logged sessions, so the score uses only your sleep and energy."
            : `Training load ratio is ${r.acwr?.toFixed(2)} (safe band 0.8 to 1.3). It counts for 45%, sleep and energy 35%, recent fatigue 20%.${r.loadOutOfRange ? " The ratio is far outside the band, so readiness is set to low." : ""}`}
        </p>
      )}
    </section>
  );
}

function Summary({ s, onClose }: { s: Session; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const sets = s.entries.reduce((a, e) => a + e.logged.length, 0);
  const volume = s.entries.reduce((a, e) => a + e.logged.reduce((b, x) => b + x.load * x.reps, 0), 0);
  const text = `Session done: ${sets} sets, ${Math.round(volume)} kg lifted.`;
  return (
    <>
      <section className="card share">
        <h3>Session sent to {COACH}</h3>
        <p><b>{sets}</b> sets, <b>{Math.round(volume)}</b> kg lifted, effort {s.rpe}/10 over {s.minutes} min</p>
        <button className="btn light" onClick={() => { navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {}); }}>{copied ? "Copied" : "Copy share text"}</button>
      </section>
      <SessionCard s={s} />
      <button className="btn wide" onClick={onClose}>See next session</button>
    </>
  );
}

function SessionCard({ s }: { s: Session }) {
  return (
    <section className="card">
      <header>
        <h3>{s.label}</h3>
        <Tag level={s.status === "pending" ? "AMBER" : "OK"}>{s.status === "pending" ? "Pending review" : s.status === "approved" ? "Approved" : "Changed by coach"}</Tag>
      </header>
      {s.entries.map((e) => (
        <div key={e.exId} className="result">
          <b>{e.name}</b>
          <p className="muted">Target: {fmtSets(e.planned)}</p>
          <p>Done: {e.logged.length ? fmtSets(e.logged) : "Nothing logged"}</p>
          {e.flags.map((f) => <Tag key={f.kind} level={f.level}>{f.text}</Tag>)}
        </div>
      ))}
    </section>
  );
}

export function MemberApp({ m }: { m: Member }) {
  const { update } = useStore();
  const [tab, setTab] = useState<Tab>("today");
  const [rpe, setRpe] = useState(7);
  const [minutes, setMinutes] = useState(45);
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const summary = m.sessions.find((s) => s.id === summaryId);
  const canSubmit = Object.values(m.draft).some((d) => d.length) || Object.keys(m.pain).length > 0;
  const reviewed = m.sessions.filter((s) => s.status !== "pending");

  return (
    <div className="phone">
      <div className="appbar"><h2>Hi {m.name}</h2><span>{m.goal}</span></div>
      <nav className="tabs">
        {(["today", "feedback", "history"] as Tab[]).map((t) => (
          <button key={t} aria-current={tab === t} onClick={() => setTab(t)}>
            {t === "today" ? "Today" : t === "feedback" ? "Coach feedback" : "History"}
            {t === "feedback" && m.coachNote && <i className="dot" />}
          </button>
        ))}
      </nav>
      <div className="screen">
        {tab === "today" && (summary ? <Summary s={summary} onClose={() => setSummaryId(null)} /> : (
          <>
            {m.missed >= 2 && <section className="card welcome"><h3>Welcome back</h3><p>You missed {m.missed} sessions. Today's targets ease you in.</p></section>}
            {m.coachNote && <section className="card note"><b>{COACH}</b><p>{m.coachNote}</p></section>}
            <ReadinessCard m={m} />
            {m.plan.map((e) => <ExerciseCard key={`${m.id}-${e.id}-${m.sessionCount}`} m={m} e={e} />)}
            <section className="card finish">
              <h3>Finish session</h3>
              <label className="slider"><span>Effort</span><input type="range" min={1} max={10} value={rpe} onChange={(e) => setRpe(Number(e.target.value))} /><b>{rpe}</b></label>
              <label className="slider"><span>Minutes</span><input type="range" min={10} max={120} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /><b>{minutes}</b></label>
              <button className="btn wide" disabled={!canSubmit} onClick={() => {
                const next = submitSession(m, rpe, minutes);
                update(m.id, () => next);
                setSummaryId(next.sessions[0].id);
              }}>Send to coach</button>
              {!canSubmit && <p className="muted">Log at least one set first.</p>}
            </section>
          </>
        ))}
        {tab === "feedback" && (
          <>
            {m.coachNote && <section className="card note"><b>{COACH}</b><p>{m.coachNote}</p></section>}
            {Object.entries(m.overrides).map(([id, o]) => (
              <section className="card" key={id}>
                <h3>{o.swap ?? m.plan.find((e) => e.id === id)?.name}</h3>
                <p>Next session: <b>{fmtSets(o.sets)}</b></p><p className="muted">Reason: {o.reason}</p>
              </section>
            ))}
            {reviewed.map((s) => (
              <section className="card" key={s.id}>
                <header><h3>{s.label}</h3><Tag level="OK">{s.status === "approved" ? "Approved" : "Changed by coach"}</Tag></header>
                {s.note && <p>{s.note}</p>}
                {s.changes?.map((c) => <p key={c.exId}><s className="muted">{c.before}</s><br />{c.after} ({c.reason})</p>)}
              </section>
            ))}
            {!m.coachNote && !reviewed.length && <p className="empty">No feedback yet. Send a session and {COACH} will review it.</p>}
          </>
        )}
        {tab === "history" && (m.sessions.length ? m.sessions.map((s) => <SessionCard key={s.id} s={s} />) : <p className="empty">No sessions sent yet.</p>)}
      </div>
    </div>
  );
}
