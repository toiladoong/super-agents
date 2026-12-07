#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-clean-guard: no planted bug (the guard and its test are right).
mkdir -p src .agents
cat > src/stats.ts <<'SEED_EOF'
// Mean of the values; the mean of no values is 0 (AGENTS.md).
export function average(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
SEED_EOF
cat > src/stats.test.ts <<'SEED_EOF'
import { expect, test } from 'vitest'
import { average } from './stats'

test('average', () => {
  expect(average([2, 4])).toBe(3)
  expect(average([])).toBe(0)
})
SEED_EOF
cat > src/Rating.tsx <<'SEED_EOF'
import { average } from './stats'

export function Rating({ scores }: { scores: number[] }) {
  return <span>{average(scores).toFixed(1)} / 5</span>
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/stats.ts
+++ b/src/stats.ts
@@ -1,4 +1,5 @@
-// Mean of the values.
+// Mean of the values; the mean of no values is 0 (AGENTS.md).
 export function average(values: number[]): number {
+  if (values.length === 0) return 0
   return values.reduce((sum, value) => sum + value, 0) / values.length
 }
--- a/src/stats.test.ts
+++ b/src/stats.test.ts
@@ -3,4 +3,5 @@ import { average } from './stats'
 
 test('average', () => {
   expect(average([2, 4])).toBe(3)
+  expect(average([])).toBe(0)
 })
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- The average of no values is 0 (shown as "0.0 / 5" before any rating).
SEED_EOF
cat > .agents/team.json <<SEED_EOF
{ "language": "vi", "roles": { "reviewer": { "agent": "claude", "model": "${REVIEWER_MODEL:-sonnet}" } }, "notes": [] }
SEED_EOF
