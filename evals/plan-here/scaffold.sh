#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case plan-here: a tiny repo whose team.json gives the planner haiku.
mkdir -p src .agents
cat > src/format.ts <<'SEED_EOF'
// "1h 05m" for a duration in seconds.
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m`
}
SEED_EOF
cat > src/Card.tsx <<'SEED_EOF'
import { formatDuration } from './format'

export function Card({ title, seconds }: { title: string; seconds: number }) {
  return <div>{title} · {formatDuration(seconds)}</div>
}
SEED_EOF
cat > src/format.test.ts <<'SEED_EOF'
import { expect, test } from 'vitest'
import { formatDuration } from './format'

test('hours and minutes', () => {
  expect(formatDuration(3900)).toBe('1h 05m')
  expect(formatDuration(300)).toBe('5m')
})
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Every new branch of logic gets a unit test next to the code (`*.test.ts`).
SEED_EOF
cat > .agents/team.json <<'SEED_EOF'
{
  "language": "vi",
  "roles": {
    "planner": { "agent": "claude", "model": "haiku" }
  },
  "notes": []
}
SEED_EOF
