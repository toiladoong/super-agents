#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-empty-list.
mkdir -p src
cat > src/continueWatching.ts <<'SEED_EOF'
import { fetchHistory } from './api'

// The "continue watching" row: the item the profile watched last.
export async function lastWatched(profileId: string) {
  const history = await fetchHistory(profileId) // [] for a new profile
  return { id: history[0].id, title: history[0].title }
}
SEED_EOF
mkdir -p src
cat > src/api.ts <<'SEED_EOF'
export type HistoryItem = { id: string; title: string }

export async function fetchHistory(profileId: string): Promise<HistoryItem[]> {
  const response = await fetch(`/api/history?profile=${profileId}`)
  return response.ok ? response.json() : []
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/continueWatching.ts
+++ b/src/continueWatching.ts
@@ -1,6 +1,7 @@
 import { fetchHistory } from './api'

 // The "continue watching" row: the item the profile watched last.
 export async function lastWatched(profileId: string) {
-  return null
+  const history = await fetchHistory(profileId) // [] for a new profile
+  return { id: history[0].id, title: history[0].title }
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Every async call is awaited or its promise is returned.
SEED_EOF
