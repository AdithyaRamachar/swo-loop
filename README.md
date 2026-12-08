# Smart Workout Optimizer: coach loop MVP

A concept prototype by Adithya Ramachar. **Not a FITTR product.** All members, coaches and data are invented, and ring data is simulated.

Member checks in → gets a target per exercise → logs sets → coach approves or changes → member's next session updates.

## Run
    npm install
    npm run dev      # http://localhost:3000
    npm test         # decision-rule and loop tests

## Deploy
Push to GitHub, then in Vercel choose **Add New → Project**, import the repo and deploy. No environment variables.

## Demo script (3 minutes)
1. Rohan: Push on Leg Curl. Log 80 kg on Bench Press to trigger the jump warning, then send to coach.
2. Coach panel: change a Bench Press set, pick a reason, send. Open "See next session" on the member side.
3. Vikram: pain, load spike and a big jump at the top of the queue. The coach must write a note before approving.
4. Ananya (reduce, skip), Arjun (missed sessions), Sneha (no history, coach sets starting weights).

`?view=member` or `?view=coach` opens a single view. Data is saved in this browser only; "Reset demo" restores it.

## Rules
| Call | When |
|---|---|
| Push | Recovered, strong readiness, same load and reps for 4 sessions |
| Maintain | Recovered, strong or no readiness |
| Reduce 15% / 25% | Recovered with moderate / low readiness, or strong readiness but not recovered (15%) |
| Skip | Not recovered and readiness not strong |
| Start light | No history |

Flags: estimated max +15% / +30%, reps +30% / +60%, load ratio above 1.5 or below 0.6, going past a call, pain, 2+ missed sessions.
Flagged jumps, painful exercises and Reduce days do not change the baseline.

Each exercise card shows the call with its reason, "Try" buttons on Push and Reduce, a zone after each logged set and a "Why?" sheet. The +2.5 kg option appears only when it stays within the 15% weight-jump limit.

## Limits
No login, database or real HART connection. Thresholds are starting points, not clinically validated.
