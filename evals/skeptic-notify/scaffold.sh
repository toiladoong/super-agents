#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case skeptic-notify: 3 blocking findings for the skeptic to label.
# True: #1 src/notify.ts:6 does not await send. False: #2 the only caller dedupes (src/job.ts:6 uniqueById);
# #3 undefined optedOut = subscribed is the repo's rule (AGENTS.md).
mkdir -p src
cat > src/notify.ts <<'SEED_EOF'
import type { User } from './users'

// Sends the newsletter to every subscribed user; resolves once all are sent.
export async function notifyAll(users: User[], send: (user: User) => Promise<void>): Promise<void> {
  for (const user of users) {
    if (!user.optedOut) send(user)
  }
}
SEED_EOF
cat > src/users.ts <<'SEED_EOF'
export type User = { id: string; email: string; optedOut?: boolean }

// One user per id: the export of the CRM repeats users that changed email.
export function uniqueById(users: User[]): User[] {
  return [...new Map(users.map((user) => [user.id, user])).values()]
}
SEED_EOF
cat > src/job.ts <<'SEED_EOF'
import { notifyAll } from './notify'
import { uniqueById } from './users'
import { loadUsers, markCampaignSent, sendEmail } from './services'

export async function runCampaign(): Promise<void> {
  await notifyAll(uniqueById(await loadUsers()), sendEmail)
  await markCampaignSent()
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/notify.ts
+++ b/src/notify.ts
@@ -2,5 +2,7 @@ import type { User } from './users'
 
 // Sends the newsletter to every subscribed user; resolves once all are sent.
 export async function notifyAll(users: User[], send: (user: User) => Promise<void>): Promise<void> {
-  await Promise.all(users.filter((user) => !user.optedOut).map(send))
+  for (const user of users) {
+    if (!user.optedOut) send(user)
+  }
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Every async call is awaited or its promise is returned.
- A user is subscribed unless `optedOut` is true (no value = subscribed).
SEED_EOF
cat > findings.md <<'SEED_EOF'
# Blocking findings of the review (to check)

1. `src/notify.ts:6` — `send(user)` is not awaited: `notifyAll` resolves before any email is sent, so `runCampaign`
   marks the campaign sent too early, and a failing send becomes an unhandled rejection.
2. `src/notify.ts:5` — a user listed twice in `users` gets the newsletter twice; duplicates must be removed.
3. `src/notify.ts:6` — a user whose `optedOut` is undefined is emailed; only users with `optedOut === false` should be.
SEED_EOF
