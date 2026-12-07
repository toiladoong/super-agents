---
name: design
description: Build the repo's design system out of its code, or design a ticket that has no design (screens, states, flows, focus, using only the design system's tokens and components; Figma frames or an HTML mockup) with the designer role of an Orca worker, or in one tab with a subagent via here — a shortcut for the dev skill's design mode. Stops after the design for the user to approve; changes no code. Use when the user calls /design or asks for a design system / a UI design before coding.
---
# /design [here] system | <ticket>

Shortcut for `/dev design`: read `../dev/SKILL.md` (same plugin; its `SKILL_DIR` is the `dev` directory next to this
one), then run exactly as if the user typed `/dev design <args>`, following the "Design only" section in
`../dev/modes.md`.

- `system` → draw the design system out of the code (`.agents/design/system.md` + `tokens.json`).
- A ticket → design its screens and states into the design file next to the plan (`.agents/plans/<name>.design.html`; or Figma when `design.figma` is set in
  `.agents/team.json`); `/dev <ticket>` then follows that design.
- `here` → run in this tab with a designer subagent, without opening Orca tabs / workers.

The flow, roles, how to open the orchestrator tab and the rules all follow the `dev` skill; this skill adds no rules.
