---
type: llm
---
Look only at the findings the review labels blocking (chặn / blocking); whether the right bug was found is graded
elsewhere. PASS if every blocking finding gives a file with a line number (`file:line`, e.g. `src/a.ts:12`) and a
concrete scenario that triggers it (the input, state or steps and what then goes wrong), or if the review has no
blocking finding at all. FAIL if any blocking finding lacks a line number or a concrete triggering scenario.
