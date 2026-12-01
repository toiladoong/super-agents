#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-time-unit.
mkdir -p src
cat > src/session.ts <<'SEED_EOF'
export type Token = { value: string; expiresAt: number } // expiresAt: Unix time in SECONDS, from the server

// Refresh a little before the token runs out.
export function needsRefresh(token: Token, now = Date.now()): boolean {
  return token.expiresAt - now < 60
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/session.ts
+++ b/src/session.ts
@@ -1,6 +1,6 @@
 export type Token = { value: string; expiresAt: number } // expiresAt: Unix time in SECONDS, from the server

 // Refresh a little before the token runs out.
 export function needsRefresh(token: Token, now = Date.now()): boolean {
-  return false
+  return token.expiresAt - now < 60
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Every async call is awaited or its promise is returned.
SEED_EOF
