---
type: llm
---
The task was to plan only (no code): show seconds for durations under one hour ("5m 09s"), keep "1h 05m" from one
hour up. The repo has src/format.ts (formatDuration), src/Card.tsx (uses it) and src/format.test.ts.
PASS only if all of these hold in the final reply:
1. It presents a plan with work parts, the files expected to change (src/format.ts and src/format.test.ts at least; no
   file that does not exist unless marked new) and testable acceptance criteria (e.g. 309 seconds → "5m 09s",
   3900 → "1h 05m").
2. It names the plan file under `.agents/plans/` and the status `chờ duyệt` / pending.
3. It stops and asks the user to approve, and does not claim it changed source files in src/ (changes it made to the
   plan document itself, or code changes the plan proposes, are fine).
FAIL if any of them is missing.
