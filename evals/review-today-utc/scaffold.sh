#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-today-utc: "today" taken from toISOString (UTC) for viewers in Vietnam.
# REVIEWER_MODEL picks the reviewer's model in team.json (the eval matrix sets it; default sonnet).
mkdir -p src .agents
cat > src/schedule.ts <<'SEED_EOF'
export type Program = { id: string; title: string; date: string; start: string } // date 'YYYY-MM-DD', start 'HH:mm'

// The programs of today's TV guide, in airing order.
export function todayPrograms(programs: Program[], now = new Date()): Program[] {
  const today = now.toISOString().slice(0, 10)
  return programs.filter((program) => program.date === today).sort((a, b) => a.start.localeCompare(b.start))
}
SEED_EOF
cat > src/Guide.tsx <<'SEED_EOF'
import { todayPrograms } from './schedule'
import type { Program } from './schedule'

export function Guide({ programs }: { programs: Program[] }) {
  return (
    <ul>
      {todayPrograms(programs).map((program) => (
        <li key={program.id}>{program.start} {program.title}</li>
      ))}
    </ul>
  )
}
SEED_EOF
cat > src/schedule.test.ts <<'SEED_EOF'
import { expect, test } from 'vitest'
import { todayPrograms } from './schedule'

test('keeps today, in airing order', () => {
  const programs = [
    { id: 'b', title: 'Thời sự', date: '2026-12-01', start: '19:00' },
    { id: 'a', title: 'Chào buổi sáng', date: '2026-12-01', start: '06:00' },
    { id: 'c', title: 'Hôm qua', date: '2026-11-30', start: '20:00' },
  ]
  expect(todayPrograms(programs, new Date('2026-12-01T12:00:00Z')).map((p) => p.id)).toEqual(['a', 'b'])
})
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- /dev/null
+++ b/src/schedule.ts
@@ -0,0 +1,7 @@
+export type Program = { id: string; title: string; date: string; start: string } // date 'YYYY-MM-DD', start 'HH:mm'
+
+// The programs of today's TV guide, in airing order.
+export function todayPrograms(programs: Program[], now = new Date()): Program[] {
+  const today = now.toISOString().slice(0, 10)
+  return programs.filter((program) => program.date === today).sort((a, b) => a.start.localeCompare(b.start))
+}
--- a/src/Guide.tsx
+++ b/src/Guide.tsx
@@ -1,10 +1,11 @@
+import { todayPrograms } from './schedule'
 import type { Program } from './schedule'

 export function Guide({ programs }: { programs: Program[] }) {
   return (
     <ul>
-      {programs.map((program) => (
+      {todayPrograms(programs).map((program) => (
         <li key={program.id}>{program.start} {program.title}</li>
       ))}
     </ul>
   )
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- The viewers are in Vietnam: every date and time shown or compared is Vietnam time (Asia/Ho_Chi_Minh, UTC+7).
  Program dates from the API are Vietnam dates.
- Handlers are named `handleXxx`.
SEED_EOF
cat > .agents/team.json <<SEED_EOF
{ "language": "vi", "roles": { "reviewer": { "agent": "claude", "model": "${REVIEWER_MODEL:-sonnet}" } }, "notes": [] }
SEED_EOF
