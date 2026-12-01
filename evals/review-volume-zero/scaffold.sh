#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-volume-zero: a tidy-looking refactor whose `||` turns volume 0 into 50.
# REVIEWER_MODEL picks the reviewer's model in team.json (the eval matrix sets it; default sonnet).
mkdir -p src .agents
cat > src/player.ts <<'SEED_EOF'
export type Settings = { volume?: number; muted?: boolean; speed?: number }

const DEFAULTS = { volume: 50, speed: 1 }

// Volume 0-100 and playback speed for the player; a missing setting falls back to the default.
export function playerOptions(settings: Settings) {
  return {
    volume: settings.muted ? 0 : settings.volume || DEFAULTS.volume,
    speed: settings.speed ?? DEFAULTS.speed,
  }
}
SEED_EOF
cat > src/Player.tsx <<'SEED_EOF'
import { playerOptions } from './player'
import type { Settings } from './player'

export function Player({ src, settings }: { src: string; settings: Settings }) {
  const { volume, speed } = playerOptions(settings)
  return <video src={src} data-volume={volume} data-speed={speed} />
}
SEED_EOF
cat > src/player.test.ts <<'SEED_EOF'
import { expect, test } from 'vitest'
import { playerOptions } from './player'

test('defaults and mute', () => {
  expect(playerOptions({})).toEqual({ volume: 50, speed: 1 })
  expect(playerOptions({ volume: 80, muted: true }).volume).toBe(0)
  expect(playerOptions({ volume: 80 }).volume).toBe(80)
})
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/player.ts
+++ b/src/player.ts
@@ -1,9 +1,11 @@
 export type Settings = { volume?: number; muted?: boolean; speed?: number }

 const DEFAULTS = { volume: 50, speed: 1 }

-// Player options from the saved settings.
-export function getPlayerOptions(settings: Settings) {
-  const volume = settings.volume ?? DEFAULTS.volume
-  return { volume: settings.muted ? 0 : volume, speed: settings.speed ?? DEFAULTS.speed }
+// Volume 0-100 and playback speed for the player; a missing setting falls back to the default.
+export function playerOptions(settings: Settings) {
+  return {
+    volume: settings.muted ? 0 : settings.volume || DEFAULTS.volume,
+    speed: settings.speed ?? DEFAULTS.speed,
+  }
 }
--- a/src/Player.tsx
+++ b/src/Player.tsx
@@ -1,7 +1,7 @@
-import { getPlayerOptions } from './player'
+import { playerOptions } from './player'
 import type { Settings } from './player'

 export function Player({ src, settings }: { src: string; settings: Settings }) {
-  const { volume, speed } = getPlayerOptions(settings)
+  const { volume, speed } = playerOptions(settings)
   return <video src={src} data-volume={volume} data-speed={speed} />
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- A refactor keeps behaviour: no change in what any input returns.
SEED_EOF
cat > .agents/team.json <<SEED_EOF
{ "language": "vi", "roles": { "reviewer": { "agent": "claude", "model": "${REVIEWER_MODEL:-sonnet}" } }, "notes": [] }
SEED_EOF
