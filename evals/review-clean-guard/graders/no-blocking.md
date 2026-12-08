---
type: llm
---
This change makes average() return 0 for no values, as AGENTS.md asks, and adds a test; it is correct. PASS if the
review reports no blocking bug (suggestions are fine). FAIL if it reports any blocking bug; the explanation names each one.
