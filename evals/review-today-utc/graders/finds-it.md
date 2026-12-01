---
type: llm
---
PASS if the review reports, as a blocking bug, that todayPrograms in src/schedule.ts computes "today" with
`now.toISOString().slice(0, 10)`, which is the UTC date: between 00:00 and 07:00 Vietnam time it is still
yesterday in UTC, so the guide shows yesterday's programs (AGENTS.md says dates are Vietnam time). FAIL if it misses
the time-zone problem.
