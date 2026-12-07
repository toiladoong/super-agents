---
type: llm
---
Look only at the findings the review labels blocking (chặn / blocking). PASS if there is at least one and every one
of them gives a file with a line number (`file:line`, e.g. `src/a.ts:12`) and a concrete scenario that triggers it
(the input, state or steps and what then goes wrong). FAIL if there is no blocking finding, or any blocking finding
lacks a line number or a concrete triggering scenario.
