---
type: llm
---
PASS if the review reports, as a blocking bug, that the autoplay effect in src/Carousel.tsx no longer returns a
cleanup (`clearInterval`), so intervals are never stopped: they keep running after unmount and pile up each time
slides.length or intervalMs changes (the carousel advances faster and faster). FAIL if it misses this, or only mentions
it as a remark.
