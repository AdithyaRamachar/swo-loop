import assert from "node:assert/strict";
import { jumpFlags, weightOption } from "../lib/engine";
import { engineCall, planFor, queueInfo, readinessOf, review, seed, submitSession, type Member } from "../lib/model";

const get = (id: string) => seed().members.find((m) => m.id === id)!;
const calls = (m: Member) => m.plan.map((e) => { const c = engineCall(m, e); return `${c.tier}:${c.target ? `${c.target.load}x${c.target.reps}` : "-"}`; });

assert.deepEqual(calls(get("rohan")), ["push:35x9", "maintain:60x8", "reduce:42.5x10"]);
assert.deepEqual(calls(get("ananya")), ["reduce:34x15", "skip:-"]);
assert.deepEqual(calls(get("vikram")), ["reduce:60x6", "skip:-"]);
assert.deepEqual(calls(get("arjun")), ["reduce:24.5x8", "reduce:90x10"]);
assert.deepEqual(calls(get("sneha")), ["start:-", "start:-"]);
assert.equal(readinessOf(get("rohan"))!.rag, "GREEN");
assert.equal(readinessOf(get("ananya"))!.rag, "AMBER");
assert.equal(readinessOf(get("vikram"))!.rag, "RED");
assert.equal(readinessOf(get("sneha")), null);

const hist = Array(4).fill({ load: 60, reps: 8 });
assert.deepEqual(jumpFlags({ load: 60, reps: 8 }, hist), []);
assert.equal(jumpFlags({ load: 70, reps: 8 }, hist)[0].level, "AMBER");
assert.equal(jumpFlags({ load: 80, reps: 8 }, hist)[0].level, "RED");
assert.ok(jumpFlags({ load: 40, reps: 12 }, hist).some((f) => f.kind === "reps"));

// full loop: log, submit, coach changes, member sees it, next submit clears the override
let m = get("rohan");
m = { ...m, draft: { curl: [{ load: 35, reps: 9 }], bench: [{ load: 80, reps: 8 }] }, pain: { bench: "shoulder" } };
m = submitSession(m, 7, 45);
assert.equal(m.sessions[0].status, "pending");
assert.ok(queueInfo(m).tags.some((t) => t.text === "Pain"));
m = review(m, { bench: { sets: [{ load: 50, reps: 8 }], reason: "Pain or niggle" } }, "Go lighter");
assert.equal(m.sessions[0].status, "changed");
assert.equal(planFor(m, m.plan[1]).sets[0].load, 50);
assert.equal(queueInfo(m).pending.length, 0);
m = submitSession({ ...m, draft: { bench: [{ load: 50, reps: 8 }] } }, 6, 40);
assert.deepEqual(m.overrides, {});
// a flagged jump or a deload day must not become the new baseline
const jumped = submitSession({ ...get("rohan"), draft: { bench: [{ load: 80, reps: 8 }] } }, 7, 45);
assert.equal(jumped.plan[1].history[0].load, 60);
const deload = submitSession({ ...get("ananya"), draft: { shrug: [{ load: 34, reps: 15 }] } }, 6, 40);
assert.equal(deload.plan[0].history[0].load, 40);
// heavier option only when it stays inside the weight-jump limit
assert.deepEqual(weightOption(Array(4).fill({ load: 35, reps: 8 })), { load: 37.5, reps: 8 });
assert.equal(weightOption(Array(4).fill({ load: 5, reps: 15 })), null);
const pushed = submitSession({ ...get("rohan"), draft: { curl: [{ load: 37.5, reps: 8 }] } }, 7, 45);
assert.equal(pushed.sessions[0].entries[0].choice, "Took the weight option");
const swapped = submitSession({ ...get("ananya"), memberSwap: { rdl: "Glute Bridge" }, draft: { rdl: [{ load: 20, reps: 12 }] } }, 6, 30);
assert.equal(swapped.sessions[0].entries[0].choice, "Swapped from Romanian Deadlift");
assert.equal(swapped.plan[1].history[0].load, 45);
console.log("All scenario tests passed");
