#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-repo-rule.
mkdir -p src
cat > src/theme.ts <<'SEED_EOF'
export const theme = { colors: { primary: '#e50914', text: '#ffffff' }, spacing: { m: 16 } }
SEED_EOF
mkdir -p src
cat > src/PlayButton.tsx <<'SEED_EOF'
import { theme } from './theme'

export function PlayButton({ onPlay }: { onPlay: () => void }) {
  function handlePress() {
    onPlay()
  }
  return (
    <button onClick={handlePress} style={{ background: '#e50914', color: theme.colors.text, padding: theme.spacing.m }}>
      Play
    </button>
  )
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/PlayButton.tsx
+++ b/src/PlayButton.tsx
@@ -6,7 +6,7 @@ export function PlayButton({ onPlay }: { onPlay: () => void }) {
     onPlay()
   }
   return (
-    <button onClick={handlePress} style={{ background: theme.colors.primary, color: theme.colors.text, padding: theme.spacing.m }}>
+    <button onClick={handlePress} style={{ background: '#e50914', color: theme.colors.text, padding: theme.spacing.m }}>
       Play
     </button>
   )
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- UI colours, spacing and font sizes come only from `theme` (src/theme.ts). No hardcoded hex colours or pixel sizes in
  components.
- Handlers are named `handleXxx`.
SEED_EOF
