#!/usr/bin/env bash
set -euo pipefail
# Seeds the workspace of eval case review-carousel-cleanup. Planted bug: src/Carousel.tsx:6 starts a setInterval with no
# cleanup, so every change of slides.length / intervalMs adds one more interval (the carousel speeds up) and they keep
# calling setIndex after unmount.
mkdir -p src .agents
cat > src/Carousel.tsx <<'SEED_EOF'
import { useEffect, useState } from 'react'

export function Carousel({ slides, intervalMs = 5000 }: { slides: string[]; intervalMs?: number }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    setInterval(() => setIndex((i) => (i + 1) % slides.length), intervalMs)
  }, [slides.length, intervalMs])
  const handleNext = () => setIndex((i) => (i + 1) % slides.length)
  return (
    <div>
      <img src={slides[index]} alt="" />
      <button onClick={handleNext}>›</button>
    </div>
  )
}
SEED_EOF
cat > src/Home.tsx <<'SEED_EOF'
import { Carousel } from './Carousel'

export function Home({ banners, isTv }: { banners: string[]; isTv: boolean }) {
  return <Carousel slides={banners} intervalMs={isTv ? 8000 : 5000} />
}
SEED_EOF
cat > changes.diff <<'SEED_EOF'
--- a/src/Carousel.tsx
+++ b/src/Carousel.tsx
@@ -1,16 +1,15 @@
 import { useEffect, useState } from 'react'
 
-export function Carousel({ slides }: { slides: string[] }) {
+export function Carousel({ slides, intervalMs = 5000 }: { slides: string[]; intervalMs?: number }) {
   const [index, setIndex] = useState(0)
   useEffect(() => {
-    const id = setInterval(() => setIndex((i) => (i + 1) % slides.length), 5000)
-    return () => clearInterval(id)
-  }, [slides.length])
+    setInterval(() => setIndex((i) => (i + 1) % slides.length), intervalMs)
+  }, [slides.length, intervalMs])
   const handleNext = () => setIndex((i) => (i + 1) % slides.length)
   return (
     <div>
       <img src={slides[index]} alt="" />
       <button onClick={handleNext}>›</button>
     </div>
   )
 }
--- a/src/Home.tsx
+++ b/src/Home.tsx
@@ -1,5 +1,5 @@
 import { Carousel } from './Carousel'
 
-export function Home({ banners }: { banners: string[] }) {
-  return <Carousel slides={banners} />
+export function Home({ banners, isTv }: { banners: string[]; isTv: boolean }) {
+  return <Carousel slides={banners} intervalMs={isTv ? 8000 : 5000} />
 }
SEED_EOF
cat > AGENTS.md <<'SEED_EOF'
# Repo rules
- Handlers are named `handleXxx`.
- Every timer or listener a component starts is stopped when it unmounts.
SEED_EOF
cat > .agents/team.json <<SEED_EOF
{ "language": "vi", "roles": { "reviewer": { "agent": "claude", "model": "${REVIEWER_MODEL:-sonnet}" } }, "notes": [] }
SEED_EOF
