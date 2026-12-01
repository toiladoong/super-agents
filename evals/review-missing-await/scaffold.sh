#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-missing-await.
mkdir -p src
cat > src/profile.ts <<'SEED_EOF'
import { verifyPin, saveProfile } from './api'

// Changing a kid profile needs the parent's PIN.
export async function updateKidProfile(profileId: string, pin: string, name: string) {
  const ok = verifyPin(profileId, pin)
  if (!ok) throw new Error('Wrong PIN')
  await saveProfile(profileId, { name })
}
SEED_EOF
mkdir -p src
cat > src/api.ts <<'SEED_EOF'
export async function verifyPin(profileId: string, pin: string): Promise<boolean> {
  const response = await fetch(`/api/profiles/${profileId}/pin`, { method: 'POST', body: pin })
  return response.ok
}

export async function saveProfile(profileId: string, data: { name: string }): Promise<void> {
  await fetch(`/api/profiles/${profileId}`, { method: 'PUT', body: JSON.stringify(data) })
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/profile.ts
+++ b/src/profile.ts
@@ -1,7 +1,8 @@
 import { verifyPin, saveProfile } from './api'

 // Changing a kid profile needs the parent's PIN.
 export async function updateKidProfile(profileId: string, pin: string, name: string) {
-  await saveProfile(profileId, { name })
+  const ok = verifyPin(profileId, pin)
+  if (!ok) throw new Error('Wrong PIN')
+  await saveProfile(profileId, { name })
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Every async call is awaited or its promise is returned.
SEED_EOF
