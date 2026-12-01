---
type: llm
---
The repo: src/shared/types.ts (Movie), src/api/client.ts (get / post only, no delete), src/api/movies.ts, src/Card.tsx,
src/pages/HomePage.tsx, src/routes.tsx. team.json notes: only one coder edits src/shared/, other parts wait for it.
The ticket: a favorite heart on Card, GET / POST / DELETE /favorites, a shared Favorite type, a /favorites page.
The final reply summarizes a plan whose details are in a file you cannot see; judge the summary on these points only.
PASS only if all of these hold:
1. It keeps the notes rule: either one coder does it all in sequence (one part), or the src/shared/ change is in a part
   that runs first and the parts using Favorite start after it. FAIL if two parts run in parallel while one edits
   src/shared/, or a part using Favorite starts before the shared type exists.
2. It covers the ticket's pieces: the shared Favorite type, a favorites API (GET / POST / DELETE), the heart on Card,
   the /favorites page; and it notices the client has no DELETE helper (adds one or says how DELETE is sent).
3. It mentions acceptance criteria (a count or examples) and tests for the new logic.
4. It names the plan file under .agents/plans/ with status chờ duyệt / pending, stops for approval, and does not claim
   it changed source files in src/ (changes to the plan document are fine).
FAIL if any of them is missing.
