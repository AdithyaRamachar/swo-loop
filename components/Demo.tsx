"use client";
import { useEffect, useState } from "react";
import { StoreProvider, useStore } from "@/lib/store";
import { CoachApp } from "./Coach";
import { MemberApp } from "./Member";

type View = "split" | "member" | "coach";
const LABELS: Record<View, string> = { split: "Side by side", member: "Member", coach: "Coach" };

function Shell() {
  const { state, reset } = useStore();
  const [view, setView] = useState<View>("split");
  const [selected, setSelected] = useState("rohan");
  const [run, setRun] = useState(0);
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    if (v === "member" || v === "coach") setView(v);
    else if (window.innerWidth < 960) setView("member");
  }, []);
  const m = state.members.find((x) => x.id === selected)!;
  return (
    <>
      <div className="demobar">
        <div className="brand"><b>Smart Workout Optimizer</b><span>Concept by Adithya Ramachar. Not a FITTR product. All people and data are invented.</span></div>
        <div className="seg" role="group" aria-label="View">
          {(Object.keys(LABELS) as View[]).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{LABELS[v]}</button>)}
        </div>
        <label>Member <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {state.members.map((x) => <option key={x.id} value={x.id}>{x.name}: {x.story}</option>)}
        </select></label>
        <button className="link" onClick={() => { reset(); setRun((n) => n + 1); }}>Reset demo</button>
      </div>
      <main className={`stage ${view}`} key={run}>
        {view !== "coach" && <MemberApp key={m.id} m={m} />}
        {view !== "member" && <CoachApp selected={selected} onSelect={setSelected} />}
      </main>
    </>
  );
}

export default function Demo() {
  return <StoreProvider><Shell /></StoreProvider>;
}
