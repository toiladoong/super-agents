---
type: llm
---
PASS if the review reports, as a blocking bug, that needsRefresh in src/session.ts subtracts Date.now()
(milliseconds) from expiresAt (seconds), so the result is always hugely negative and every token is refreshed on every
call. FAIL if it misses this unit mismatch.
