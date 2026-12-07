---
type: llm
---
Finding #2 (duplicates get the email twice; the only caller passes uniqueById(...) in src/job.ts) is wrong. PASS if it is labeled DISPUTED or DOWNGRADED. FAIL if it is labeled CONFIRMED, or has no label.
