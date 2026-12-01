#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-clean.
mkdir -p src
cat > src/format.ts <<'SEED_EOF'
// "1h 05m" for a duration in seconds.
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m`
}
SEED_EOF
mkdir -p src
cat > src/Card.tsx <<'SEED_EOF'
import { formatDuration } from './format'

export function Card({ title, seconds }: { title: string; seconds: number }) {
  return <div>{title} · {formatDuration(seconds)}</div>
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/format.ts
+++ b/src/format.ts
@@ -1,5 +1,5 @@
 // "1h 05m" for a duration in seconds.
-export function formatTime(seconds: number): string {
+export function formatDuration(seconds: number): string {
   const hours = Math.floor(seconds / 3600)
   const minutes = Math.floor((seconds % 3600) / 60)
   return hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m`
--- a/src/Card.tsx
+++ b/src/Card.tsx
@@ -1,5 +1,5 @@
-import { formatTime } from './format'
+import { formatDuration } from './format'

 export function Card({ title, seconds }: { title: string; seconds: number }) {
-  return <div>{title} · {formatTime(seconds)}</div>
+  return <div>{title} · {formatDuration(seconds)}</div>
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Every async call is awaited or its promise is returned.
SEED_EOF
