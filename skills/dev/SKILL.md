---
name: dev
description: Run a ticket / feature with a team of Orca workers — the orchestrator coordinates (research) → (design) → planner → coder → review → test (→ design check); /dev design builds a design system or a ticket's design then stops; /dev ops sets up, deploys and checks environments; /dev plan only makes the plan (saved to .agents/plans/<ticket>.md) then stops; /dev review for code already written; /dev research only investigates, or with idea weighs whether an idea is worth pursuing (evidence for / against, verdict, cheapest next step); /dev debug finds a bug's root cause (reproduce, hypotheses, evidence) before a test-first fix; /dev audit checks the quality of the whole repo or some folders (with ponytail-audit) and reports, fixing nothing; /dev status shows which workers are busy / idle. Roles and AIs come from the repo's .agents/team.json (default Claude). Use when the user calls /dev, or asks to split work across several agents / Orca workers.
---
# /dev <ticket or description> [--research] [no-design] [env <name|url>]  ·  /dev plan [here] <ticket>  ·  /dev design [here] system | <ticket>  ·  /dev ops setup | deploy | check [env]  ·  /dev research [here] [idea] <question or idea>  ·  /dev review [here] <ticket> [branch] [env <name|url>]  ·  /dev audit [here] [path …]  ·  /dev debug [here] <bug>  ·  /dev status

`SKILL_DIR` = absolute path of the folder holding this file. Default roles are in `SKILL_DIR/roles/`, secondary modes
in `SKILL_DIR/modes.md`.

## Who runs this skill
- **Prompt starts with "You are the orchestrator"** → you are the orchestrator: read `SKILL_DIR/roles/orchestrator.md`,
  then follow the flow below.
- **`/dev status`** → do not open an orchestrator tab, follow the "Monitoring" section in `modes.md`.
- **`plan` with the `here` flag** → do not open an orchestrator tab: you make the plan right in this tab, per the
  "Plan only" section in `modes.md`.
- **`review` with the `here` flag** → do not open an orchestrator tab: you are the orchestrator in this tab, follow
  the "In one tab" section in `modes.md` (subagents instead of Orca workers).
- **`research` with the `here` flag** → do not open an orchestrator tab: run the "Research only" section of
  `modes.md` in this tab with subagents.
- **`debug`** → the "Debug a bug" section in `modes.md`; with `here` you run it in this tab with subagents,
  otherwise open an orchestrator tab as below.
- **`audit`** → the "Audit the repo" section in `modes.md`; with `here` you run it in this tab with subagents,
  otherwise open an orchestrator tab as below.
- **`ops`** → the "Ops" section in `modes.md`, always in this tab (no orchestrator tab): the deploy guard opens only
  for the person's own prompt in this session.
- **`design`** → the "Design only" section in `modes.md`; with `here` you run it in this tab with a designer subagent,
  otherwise open an orchestrator tab as below.
- **Otherwise** (the user types `/dev` in a normal session) → open an orchestrator tab then stop, do not run the flow
  yourself:

  ```
  orca agent launch --agent <orchestrator.agent> [--model <orchestrator.model>] [--effort <orchestrator.effort>] \
    --worktree current --focus \
    --prompt "You are the orchestrator. Read <SKILL_DIR>/SKILL.md and run with: <the arguments as /dev gets them>"
  ```

  `--effort` only with an `orchestrator.model` and when team.json's `effort` is not `off`.
  The arguments as `/dev` gets them: what the user typed after `/dev`; from a shortcut skill, its mode first —
  `/review ABC-1` → `review ABC-1`, `/audit web/` → `audit web/`, `/research idea X` → `research idea X`, `/debug X` → `debug X`, `/design system` → `design system`, `/ops check` → `ops check`. Without the mode word the orchestrator would take
  `ABC-1` / `web/` for a new ticket and start coding.

  Tell the user: discussion, spec approval and acceptance happen in the orchestrator tab. If the user says "be the
  orchestrator here" → skip this, you are the orchestrator.

The orchestrator uses Orca mechanics (worker-start, send, when woken up...) per the `orchestration` skill
(`orca skills get orchestration`) — read it first. This skill only defines the flow and the rules.

## Config
Read `.agents/team.json` at the repo root; if missing, use `SKILL_DIR/team.default.json`.
- `roles.<role>`: `agent` (Orca id: claude, codex, antigravity, cursor, opencode...), `model` (optional), `effort`
  (optional, a fixed level; see "Effort"), `role` (role prompt file, path from the repo root). Roles: `orchestrator`, `researcher`, `designer`, `planner`, `coder`, `reviewer`, `tester`, `devops`.
  Role missing from the file → `agent: claude`, no `--model`. Role missing `role` → `SKILL_DIR/roles/<role>.md`.
- `roles.<role>.fallback` (optional): the AIs to move that role's work to when its worker hits a usage limit, tried in
  order, e.g. `"coder": { "agent": "claude", "fallback": [{ "agent": "antigravity", "model": "..." }] }` (`model` /
  `effort` optional). `"fallback": []` → no fallback, ask the user. Role without `fallback` → the top-level `fallback`
  map (agent → list) of the repo's `.agents/team.json`, else of `team.default.json` (`claude` → `antigravity`); no entry
  for its agent → no fallback, ask the user. An entry with the role's own agent is skipped. `roles.<role>.fallbackAsk`:
  `true` asks the user before moving, `false` moves at once; unset → `team.default.json`'s value for that role; unset
  there too (a role the repo added) → ask first. See "Usage limit".
- `notes`: the repo's own rules (shared folders, resources only the tester uses, skills to read...). The orchestrator
  reads and applies them when splitting work, copying the relevant part into each worker's spec.
- `reviewRules` (optional): review rules per path, glob → rule files (paths from the repo root), e.g.
  `{ "web/**": [".agents/skills/web/SKILL.md"], "shared/**/data/**": [".claude/rules/data-layer.md"] }`. Each
  reviewer's spec lists the rule files whose globs match its changed files, to read before reviewing. `"**"` →
  the repo's **review precedents** file (e.g. `.agents/review-precedents.md`): past bugs that read as fine at first,
  one line each as the case to check; read in every review, fed by the reviewer's lessons.
- `environments` (optional): real environments the tester may test on, name → URL, e.g.
  `{ "develop": "https://develop.example.com", "staging": "https://staging.example.com", "production": "https://example.com" }`. `env <name>` picks one, `env <url>`
  gives a URL directly; a name with an empty URL is not set up yet → ask the user for it (`env` counts only when followed by such a name or an `http(s)://` URL, else it is part of the
  ticket text; the old `--env` works too). Accounts and limits for each environment go in `notes`.
- `design` (optional): `{ "system": "<path or Figma link>", "figma": "<Figma file link>" }`. `system` is the repo's
  design system (tokens / docs file, or a Figma library); empty → the designer looks for one in the repo and, once
  found or built (`/dev design system`), the orchestrator offers to write its path here. `figma` is where the designer
  may draw a ticket's design (with a Figma connector); empty → an HTML mockup.
- `ops` (optional): the environments the devops role sets up and deploys, `{ "targets": { "<env>": { "host",
  "path", "domain", "mode", "method", "zeroDowntime", "health", "version" } }, "infraFiles": [...] }` (see
  `roles/devops.md`). Never secrets: those stay in the server's `.env`. `/dev ops setup` fills it in.
- `effort`: `auto` (default: the orchestrator picks each role's level per ticket) or `off` (pass none).
- `language`: `vi` (default) or `en` — the language every reply to the user, every spec / plan file and every message
  to workers uses. Instructions here are in English; replies follow `language`.
- `voice` (optional): only the Agent Office panel's read-aloud uses it (VieNeu-TTS voice `name`); ignore it.

Command for each worker (add `--model` only when there is a `model`, `--effort` per the "Effort" section). The task title **must** start with the role, in
exactly this form, so the Agent Office panel and `/dev status` recognize it (Orca shows the task title as the tab name;
`orca terminal rename` does not reach a chat tab):

```
orca orchestration worker-start --agent <agent> [--model <model>] [--effort <level>] --worktree <...>   --task-title "<role> · <work part>" --spec "<spec>"
```

**Base branch (every mode).** Before the first worker, note the run's **base**: the branch checked out where the run
starts (`git branch --show-current`; detached → `git rev-parse HEAD`). `--worktree new-child` always comes with
`--base-branch <base>` (or the branch a part depends on): without it Orca branches from the repo's default branch (e.g.
`master`), which may not even have the app (`web/` lives on `develop`). Before creating, `orca worktree list`: a
worktree with the same name already exists → ask the user to remove it (`orca worktree rm`) or pick another name; never
reuse it. Uncommitted changes are not in a new worktree: related ones → tell the user to commit first, or use
`/dev review`.

e.g. `--task-title "reviewer · ABC-123 UI"`, `"skeptic · ABC-123"`, `"coder · ABC-123 api"` — every task, also the next
round given to a reused worker (`worker-start --terminal …`): `"tester · ABC-124 round 13"`, not `"Round 13: …"`. The orchestrator names
its own tab first thing, before the spec: `orca chat rename --name "orchestrator · <name>"` (in a terminal tab:
`orca terminal rename --title "orchestrator · <name>"`). Roles and their titles: `researcher`, `designer`, `planner`, `coder`, `reviewer`,
`skeptic` (a reviewer worker refuting issues), `tester`, `devops` — never "review" / "fix" / the ticket key in front.

## Ticket
The ticket argument is a key (e.g. `ABC-125`), a link (Jira, Figma…) or a text description.
- **Use it only if it can really be read:** for a key / link, read the content with the available tools (Jira, Figma
  skill / connector…). Cannot read it (no tool, not logged in, error) → **stop, tell the user** and ask for a
  description or access; do not guess the requirements from the ticket key. A text description is used directly as the
  requirements.
- **Name from the ticket** (file `.agents/plans/<name>.md`, worktree `<name>-<part>`, worker task titles `<role> · <name> <part>`): for
  a ticket key use the key (`ABC-125`); for a link / description shorten it: strip diacritics (e.g. Vietnamese),
  lowercase, keep only `a-z 0-9` and `-`, other characters become `-`, collapse consecutive `-`, at most 40 characters
  (e.g. "Add Sports tab to Header" → `add-sports-tab-to-header`; "Thêm tab Thể thao" → `them-tab-the-thao`).
  Use **the same name** everywhere within one run.

## Flow
0. **Research** (optional): the user adds `--research`, or the ticket has unclear points. Split into independent
   questions, one `researcher` worker per question on `--worktree current` (read-only), in parallel. Merge the answers
   into the spec; present "Options" for the user to choose if any.
0.5. **Design** (a **UI ticket**: it adds or changes screens, dialogs or what the user sees / does; `no-design` in the
   command skips the designer for the whole run; a small, low-risk ticket, the Effort table's first row, skips this
   step and UX, only the design check runs): the ticket has no design (no Figma link or images for its screens,
   no design file yet) → **one `designer` worker** designs it first (`roles/designer.md`, "design", `--worktree
   current`, task title `designer · <name>`), given the ticket's content, `design.system` / `design.figma` and the
   design file's path. The **design file** is the plan file with `.design.html` for `.md`
   (`.agents/plans/ABC-1.design.html`); where `notes` give each plan its own folder (`…/plan.md`), `design.html` in that
   folder. No design system found → it designs on what the code has, and the summary suggests
   `/dev design system`. The planner then plans from that design; the user approves both together in step 1.
1. **Spec** (the plan file is `.agents/plans/<name>.md`, or where the repo's `notes` put plans; when it already exists,
   use it, see the "Plan only" section in `modes.md`):
   - The orchestrator reads the ticket itself (the "Ticket" section: cannot be read → stop) and notes the run's base
     (the "Base branch" paragraph above).
   - **One `planner` worker writes the plan** (`roles/planner.md`, `--worktree current`, task title
     `planner · <name>`) into the plan file, status `chờ duyệt` / `pending`. Its spec gives the ticket's content (the text, not only the
     key), the research answers, the relevant `notes`, the code-graph path and the plan file's path. The plan: work
     parts, files expected to change (and the source files of a ported part), acceptance criteria, the **run plan** (the "Dependencies" section below) with
     merge-conflict risks, and the **effort** per role (the "Effort" section).
   - **UX** (a UI ticket): after the planner, the designer (the same worker when step 0.5 ran, else a new one) adds the
     plan's "UI / UX" section and its `(UX)` acceptance criteria, per "UX" in `roles/designer.md`.
   - The orchestrator **checks the plan** against the ticket: every requirement covered, the files exist, parts touching
     the same files are not parallel, each acceptance criterion testable. Gaps → back to the planner (`send`, at most 2
     rounds, like the fix rounds; it edits the file in place; still gaps after 2 → put them to the user at approval). Small fixes and rulings go in **after** the planner's last round, so a rewrite
     cannot drop them.
   - **Ask the user to approve** before moving to step 2 (this also approves the local commits in step 2 if the plan has
     sequential parts, and the step 0.5 design: its link / design file goes with the plan); then set the status to
     `đã duyệt` / `approved`. A change to the design sends the plan back to the planner for the parts it touches.
     In every mode the approval is a plain question that ends the turn; no coder starts before the user approves
     ("Approval, run and dependencies").
2. **Code**: per the run plan. One `coder` worker per part, one worktree each:
   `--worktree new-child --name <ticket>-<part> --base-branch <base>` (see "Base branch"). The coder's
   spec names the base; a coder who finds its worktree on another branch (the ticket's folders missing) stops and says
   so before editing.
   - A dependent part starts only when the part it needs has **passed review and test (PASS)** — "coder reports done"
     is not enough. Orca holds this: the dependent part's task depends on the needed part's `pass` task ("Approval,
     run and dependencies"). At PASS the orchestrator **commits locally** on that part's branch (no push, no merge; the user
     approved this with the run plan in step 1), completes the `pass` task, then starts the dependent part's task with
     its worktree from that branch (`--base-branch <branch>`).
   - The coder runs build / lint / unit tests itself; it does not use resources reserved for the tester (dev server,
     devices).
3. **Review**: a `reviewer` worker on **the coder's worktree**. If the reviewer is Claude with the ponytail plugin → the
   spec also says "run `/ponytail:ponytail-review` on the diff first". A large diff (about 50+ files or 2,000 changed lines to review) →
   several reviewers, one per module, each given its file list; add up their coverage. At depth `deep`, beside them, **one
   diff-only reviewer** in parallel (same role, spec "diff-only", task title `reviewer · <name> diff-only`): its findings join
   the others'. The diff touches `ops.infraFiles` (CI, Dockerfile, compose, proxy, deploy scripts) → a `devops` worker
   reviews those files beside them ("When reviewing infra files" in `roles/devops.md`, task title
   `devops · <name> infra`). Then follow the "Adversarial review" section below.
4. **Test**: **one** `tester` worker, testing each worktree **in turn**. The spec gives worktree + branch and the
   acceptance criteria, the reviewer's "needs a human check" ones marked. With `env` → the tester tests that real environment (URL, its notes) instead of a local
   build, per "Real environment" in the tester role; the spec names the environment and the commit it must run. Code
   not deployed there yet (the usual case in a full `/dev` run) → test locally first, then ask the user whether to
   deploy it ("Ops" in `modes.md`) and test the environment after.
   **Design check** (a UI ticket, after the tester's PASS): the designer, per "design check" in `roles/designer.md`, with
   the tester's screenshots, the approved design / Figma / source files and `design.system`; the tester takes the
   screens and states it asks for. Its blocking findings go through the skeptic and the coder like the review's; after
   the fix, the tester re-shoots those screens and the designer re-checks only those findings (closed / not_closed).
5. **Acceptance**: summarize for the user (changes, review, test table, the rulings made on the way). With ponytail:
   `/ponytail:ponytail-debt` on each worktree, put the `shortcut:` items in the summary. **Ask the user to approve**,
   offering for each branch: **merge** into its base, **open a PR** (when the repo has a remote and `gh` / `glab`
   works), **keep** the branch for later, or **discard** it; and, when `ops.targets` has environments, **deploy** to one
   after the merge ("Ops" in `modes.md`: the user's own "deploy <env>" in that tab). Merge **one branch at a time**, depended-on parts first;
   conflict → stop, tell the user, do not resolve it yourself. After acceptance, set the plan's status to `đã làm` /
   `done`.
   **Lessons** (the "Lessons" section): propose the rules the reviewers / testers found, with the same approval.
6. **Clean up** (after the user's choice): release the finished workers (`orca orchestration worker-release
   --dispatch <id>`); for merged or discarded branches, offer to remove their worktrees (`orca worktree rm`) and
   branches — ask first, never delete a kept branch or uncommitted work.

## Effort
How hard each worker thinks (Orca's `--effort`): low effort is fast and cheap, high effort misses less. Pick it per
role at step 1, write it in the spec with a one-line reason (e.g. "coder high: changes shared-web"), and let the user's
approval of the spec cover it; the user can change it there ("coder xhigh").
**Auto never goes above `high`:** `xhigh` / `max` only when a role fixes that level in team.json or the user asks for
it (at approval, or in the command).
- **Who decides:** `effort: "off"` in team.json → pass no `--effort`. A role with a fixed `effort` → that level. Else
  rate the ticket:
  - **Size:** files / parts expected to change, the ticket's story points or priority when readable, and with the code
    graph the number of places `graphify affected` lists.
  - **Risk:** auth, payments, user data, migrations, code shared per `notes`, concurrency, a bug with no known cause.
- **Levels (Claude names):**

  | Ticket | planner | coder | reviewer / skeptic | researcher | designer | tester | review depth |
  |---|---|---|---|---|---|---|---|
  | Small, low risk (copy, style, 1–2 files) | low | medium | low | – | low | low | quick |
  | Medium | medium | high | medium | medium | medium | medium | standard |
  | Large or risky | high | high | high | high | high | medium | deep |
  | Debug / audit / idea research | – | high | high | high | – | medium | deep |

  A design system (`/dev design system`) → designer high. devops: medium; setup and production deploys high.

  The planner's level comes from the orchestrator's first read of the ticket, before the plan exists.
- **Review depth** (`quick` / `standard` / `deep`, what the reviewer does; see `roles/reviewer.md`): from the same
  rating, also when `effort` is `off`; anything on the Risk list, or a branch / MR review before merge → `deep`. The
  user's word wins (`quick` / `standard` / `deep` in the command, or at approval); in the command it counts only as
  a word of its own before the ticket / branch, inside the ticket text it is the ticket's word (e.g. "quick sign-in"). It goes in the reviewer's spec.

- **Per AI:** Claude low / medium / high / xhigh / max; Codex low / medium / high / xhigh; Antigravity and Cursor up to
  high; OpenCode has none → pass nothing. Use the nearest level the AI takes.
- **Limits:** `--effort` needs `--model` — a role with no `model` gets none unless you pass that AI's usual model
  (Claude `opus` / `sonnet`) too. A reused worker (`--terminal`) keeps the effort it started with: a next round that
  needs another level gets a new worker. The orchestrator's own effort is fixed in team.json (it starts before the
  ticket is read; `high` is a good default).

## Code graph (graphify, optional)
With the `graphify` CLI ([graphify](https://github.com/Graphify-Labs/graphify)), the code's call / import graph answers
"who uses this", "what does changing it touch", "how do A and B connect" faster than grepping. Without it, everything
below falls back to grep and reading. `"codeGraph": false` in `.agents/team.json` turns all of this off.
- **Install on confirm** (the orchestrator, at the start, before any worker; `setup` does the same): `graphify --version`
  fails → ask the user **once**: "Máy chưa có graphify (đồ thị code, chạy tại máy, không gửi code ra ngoài). Cài luôn
  không?" / "graphify (local code graph, nothing leaves the machine) is not installed. Install it now?". Only on a yes:
  1. `uv tool install graphifyy` (PyPI name with double y); no `uv` → `pipx install graphifyy`; neither → install
     uv first (Windows `winget install --id astral-sh.uv -e`, macOS `brew install uv`, Linux
     `curl -LsSf https://astral.sh/uv/install.sh | sh`), then `uv tool install graphifyy`.
  2. `graphify` still not found → it is in uv's tool folder (`uv tool dir --bin`): call it by that path this run and
     tell the user `uv tool update-shell` puts it on PATH for new terminals.
  3. Check with `graphify --version`. Any step fails → report the error, go on without the graph; don't retry.
  A no → go on without it, don't ask again this run, and mention that `"codeGraph": false` stops the question for good.
  Never run `graphify install` (it adds its own hooks to the assistant): super-agents only calls the CLI.
- **Fresh graph** (after the install, or when graphify is already there; the first build of a big repo can take minutes:
  say so, and hand out work that does not need the graph meanwhile): `graphify-out/graph.json` exists →
  `graphify update .`; missing → build it with `graphify extract . --code-only` (parsed locally, nothing sent out, no
  LLM) — part of the same yes when you just installed it, otherwise ask once. Never run a mode that sends docs to an
  outside model unless the user set that up. Do not commit `graphify-out/` unless the repo already does; offer to add
  it to `.gitignore`.
- **Commands:** `graphify affected "<file or symbol>"` (what depends on it), `graphify query "<question>"`,
  `graphify path "<A>" "<B>"`, `graphify explain "<name>"`; subsystems are listed in `graphify-out/GRAPH_REPORT.md`.
- **A lead, not proof:** the graph can be stale or miss dynamic calls; confirm every point it gives by reading the code
  (`file:line`) before it goes into a spec, a finding or a verdict.
- **In each worker's spec:** whether the graph is available and, if so, the **absolute path** of the orchestrator's
  `graphify-out/graph.json`; the worker passes it to every command (`graphify affected "<x>" --graph <path>`), since a
  new worktree has no `graphify-out/` of its own. That graph shows the base code, not the worker's own changes; a
  worker that needs those runs `graphify update .` in its worktree first.

## Lessons (step 5)
Mistakes that repeat become repo rules, so the next run does not make them. At acceptance (and at the end of a `here`
run, an audit or a debug):
1. Gather the reviewers' / testers' / designer's / devops' "Lesson" lines and the blocking findings that were a kind of mistake, not a slip.
2. Drop a lesson an existing rule already covers (grep its target file); the rule being missed is worth saying, not
   adding twice.
3. Look it up in `.agents/lessons.md` (the repo's log of lessons offered): seen before → say how many times.
4. Propose **at most 2**, each with the finding that shows it and the exact files it adds or changes. What a lesson
   may be depends on its count in `.agents/lessons.md`:
   - **First time:** 1–2 lines of rule, each with the file it goes in (AGENTS.md / CLAUDE.md, `.claude/rules/…`,
     `.agents/skills/…`, `notes` in team.json, the review precedents file).
   - **Seen 2 times or more (a repeat):** a rule in words already failed to stop it, so **no line of words alone**:
     a machine check — a test that fails on the mistake, a lint rule, a hook, a rule in a check script (in
     super-agents itself `scripts/check-skills.mjs`), or an eval case — named by the file it adds or changes, with
     its content (the test / rule / case itself, not a description of it).
   - **A bug the reviewer missed** (found later by the tester, the user or production): an **eval case** that
     reproduces it is required only in super-agents' `evals/`, when the miss is the reviewer role's own (the diff
     with the bug, the code after it, and a `finds-it` grader), so the next change of the role is measured on it. That
     case is a **self-built diff** of the same kind of bug: never copy the project's code, ticket key, names, paths or
     other details of the user's project into super-agents. In
     the user's repo it is optional: the repo has an eval folder → propose an eval case there; none → propose a plain
     test that reproduces the bug.
5. **Approval before writing anything:** a plain question to the user with the proposals (add all / pick / none)
   that ends the turn, in every mode: no Orca gate, no task. No file is written, no line added, before that answer;
   never commit it (the user does).
6. After the answer, log every lesson offered in `.agents/lessons.md` — date, ticket, the proposal (rule line or the
   files of the check), added / declined — so a declined one that comes back is offered again with its count, and an
   added one is not offered twice.
Nothing to propose → say nothing about lessons.

## Dependencies (step 1)
Consider each pair of work parts (with the code graph: `graphify affected` on each part's expected files shows where
they meet). They **must run sequentially** (or be merged into one coder) when any of these signs holds:
- they edit the same file, or the same generated files;
- part B uses a module / API / component that part A creates or changes;
- the ticket says "depends on" / "after" the other part;
- migrations / schema must go in order; shared config, fixtures, global state;
- shared code per the repo's `notes`; two independent coders easily pick different designs for the same thing.

**Default to sequential**, run in parallel only when certainly independent. Small work (under ~15 minutes) runs
sequentially. Do not split work just to have more workers. Write the run plan as: `Parallel 1: [A, B] → after A: [C]`,
with the reason for each sequential point.

## Adversarial review (step 3)
- **An independent review:** the reviewer's spec gives the scope (worktree / diff, the plan's acceptance criteria, the
  source files of a ported part, the approved design) and the repo's rules from `notes` and `reviewRules`, never the bugs you suspect or which inputs to try: a reviewer handed a hypothesis
  tends to confirm it and stop looking. Your own doubts go to the skeptic round, or into the summary if the reviewer
  missed them.
- The reviewer reports only 2 levels: **blocking** (bugs, proven or marked "needs verification" for the skeptic: wrong logic, security, data loss, broken API /
  contract) and **suggestion** (style, taste, "should be more complete", redundant code that causes no bug).
  Suggestions **do not open a fix round**, they only go into the summary.
- Blocking issues exist → assign **one skeptic worker** (role `reviewer`, task title `skeptic · <name>`): try to **refute** each blocking issue —
  check the call sites, whether the code is reachable, whether the framework / elsewhere already handles it, whether
  it is only test code. Give each issue a label: `CONFIRMED` (real bug), `DOWNGRADED` (becomes a suggestion),
  `DISPUTED` (dropped), with evidence.
- Only `CONFIRMED` issues are sent to the coder to fix (`send`). The coder fixes minimally, with a test that fails on
  the old bug and passes after the fix.
- Re-review only **checks whether the issues are closed** (closed / not_closed / reopened) and the just-fixed part,
  it does not hunt for new issues.
- **At most 2 fix rounds per part.** A round is: the `CONFIRMED` issues sent to the coder, its fix, the re-review.
  The count lives in the plan file, not in your memory: before each send, read the plan's `Vòng sửa` / `Fix rounds`
  table (`part · round · issues sent · result`) and add the new row; a run with no plan file (`/dev review`, debug)
  creates `.agents/plans/<name>.md` holding only that table. The part already has 2 rows → **no third send**: stop and
  escalate to the user with the issues still open and their evidence, a plain question that ends the turn (see
  "Approval, run and dependencies"). A round the user grants gets its row too.
- Stop earlier when **there is no more progress**: issues do not narrow, only get renamed, agents get swapped,
  unrelated green tests get added → stop, tell the user with evidence.
- The same limit holds for every fix loop: the design check's findings (step 4), `/dev review`, the `here` runs and
  the fix after `/dev debug`.

## Approval, run and dependencies (worker mode)
The stop points are plain questions to the user; Orca holds only the order of sequential parts (`orca orchestration
<command> --help` gives the flags):
- **Plan approval:** ask the user a plain question ("Duyệt kế hoạch <plan file>?") and end the turn, as in a `here`
  run: no Orca gate, no approval task. No coder starts before the user approves. A change → back to the planner, then
  ask again.
- **Parts that wait on nothing** (only when the plan has no sequential point: a one-part ticket, or parts that all
  run in parallel): start each coder directly,
  `worker-start --task-title "coder · <name> <part>" --spec-file <the coder's spec> …`: no run, no task.
- **Sequential parts** (part B needs part A's result: the run plan has a sequential point): Orca holds the order, for
  every part of that plan. Before the first coder, `orca orchestration run-create --objective "<name>"`; then one task
  per part, `task-create --task-title "coder · <name> <part>" --spec-file <the coder's spec> --deps '["<id>","<id>"]'`
  (a JSON array of task ids, never a comma list: the `pass` tasks of the parts it needs; a part that needs none, such
  as the first, takes no `--deps`), and per needed part one `pass · <name> <part>` task with no worker. Start only
  the `coder ·` tasks that `task-list --ready` shows, each with
  `worker-start --task <id> …` (never `--spec` for such a part: it would make a task outside the graph). A `pass` task
  has no worker: never start one. A part reaches PASS → `task-update --id <its pass task> --status completed` after
  the local commit of step 2; its dependents become ready.
- **Escalation after 2 fix rounds:** a plain question to the user with the issues still open after 2 rounds and their
  evidence (stop / one more round / re-plan) that ends the turn; send nothing more to that coder before the answer.
- **`here` runs** have no Orca run or tasks: the same limits through the plan file, every stop a plain question that
  ends the turn.

## Usage limit (worker mode)
**First layer: Orca's own account switch.** With Orca's host setting "Switch accounts automatically" on (Claude, Codex,
Antigravity) and another managed account of the same agent with room (`orca account list`), Orca moves the worker's
chat to that account and continues it: same AI, same model, same chat. The orchestrator then gets **no** usage-limit
report at all (Orca sends one only when the chat did not move) and `worker-show` keeps showing it working. Do nothing:
no fallback, no `Fallbacks` line, and a reviewer / skeptic round stays comparable with the eval baseline. The CLI shows
neither the setting nor each account's room, so never guess them; act only on the report below.

**Second layer: the role's fallback AI**, only when Orca did not continue it by itself (the setting is off, or every
account of that agent is out).
A worker that runs out of its AI's usage reports an error (not an `escalation` message type: look at the payload) whose
`failureKind` is `usageLimitReached`, with `resetsAt`, `continuesAt`, `orcaContinues`, `dispatchId` and `taskId` (a
worker started with `--spec` / `--spec-file` has a task id too). Unless stopped, Orca restarts that worker by itself at
`continuesAt`; a `continuesAt` within 15 minutes (another account of the agent frees up soon) → let Orca continue it and
check `worker-show` after that time (still stopped → Orca reports again 15 minutes later).
Otherwise move its task to the role's fallback (see `fallback` in "Config"; a skeptic follows the `reviewer` role):
- **Ask first or move at once** (`fallbackAsk`; defaults in `team.default.json`): **ask first** for `reviewer` and
  `skeptic` (the review's eval numbers and how far its verdict can be trusted change with the AI), `planner` (the plan)
  and `devops` (deploys, servers); **move at once** for `coder`, `tester`, `researcher`, `designer`. The question is a
  plain question that ends the turn (no Orca gate), naming the role, the task, `resetsAt`, the fallback AI and "Orca
  will continue it by itself at <continuesAt>": wait for the reset / move to the fallback / stop. Already waiting on
  the user for another question → add it to that question, not a second one.
- **Before moving** (also after the user's answer): `orca orchestration worker-show --dispatch <dispatchId>`. Orca
  continued it (`activity=working`, or `lastActivity` later than `continuesAt`: a new turn) → do not move it.
- **Pick the fallback before stopping anything:** `orca agent installed --json` lists the AIs that can start on this
  host (`result.agents[].id`). Go down the role's fallback list and take the first entry whose `agent` is in it; an
  entry not installed, on the role's own agent, sharing the usage limit with it (Orca's rule: an agent that runs the
  same CLI process, such as `claude-teams` running `claude`), or already out of usage this run is skipped. None left →
  ask the user and do not stop the old worker (Orca still continues it at `continuesAt`). Then, still before the stop,
  keep the old worker's latest status: `orca orchestration worker-read --dispatch <dispatchId>` (its partial report /
  last message; read only the end, not the whole transcript).
- **Stop:** `orca orchestration worker-stop --dispatch <dispatchId>`. Go on only when it reports `processAction`
  `closed_agent_terminal` (the worker was open, now stopped). It reports `alreadySettled` (`processAction` `none`: no
  terminal was touched, the old agent may still be alive): `state` `succeeded` → read its result, do not move;
  `abandoned` → ask the user; `failed` / `stopped` → `orca orchestration worker-release --dispatch <dispatchId>` and go
  on only when it reports `processAction` `closed_agent_terminal` / `closed_exited_terminal` or `state`
  `already_released` (`release_unknown` / `retained` → ask the user). `stop_unknown` or any other error → ask the user
  and start nothing (two AIs in one worktree).
- **Start:** `orca orchestration worker-start --task <taskId> --retry-of <dispatchId> --agent <fallback agent>
  [--model <model>] [--effort <level>]` (`--retry-of` needs `--task`; without `--worktree` it reuses the same
  workspace, so the unfinished code stays). The fallback's agent differs from the old one: pass the fallback entry's
  `--model` (and its `--effort`; `--effort` needs `--model`), never one of the old AI's models, never a guessed id
  (Antigravity takes an opaque provider model id). A fallback entry without `model` starts without `--model`: on an
  agent switch Orca carries no model over (receipt `launch.effective.model` is `null`, the AI's own default); the
  receipt shows any other model than the fallback's → stop it at once and ask the user.
- **Hand over** (Orca has no CLI for its chat "Hand off to another agent"; this is its "Latest status" mode by hand):
  `--task` reuses the task's original spec, so right after the start tell the new worker:
  `orca orchestration send --to dispatch:<new dispatchId> --type handoff --subject "Continue <role> · <task>" --body
  "<the old worker's latest status, a short summary>. Read git status, git diff and the previous worker's partial
  report first, then continue from there; the workspace files win over the summary. Do not start over, do not revert
  its work."` Send the latest status only, never the whole transcript.
- **The fallback also hits the limit** (or is not installed) → the next entry of the list, from "Pick the fallback";
  the list used up → a plain question to the user.
- **Log every move** in the plan file, a `Fallbacks` section: `<time> · <role> · <task> · <from AI> → <to AI> · <reason>`.
  A reviewer / skeptic run on another AI → add that this round's eval numbers are not comparable with the baseline.
- The orchestrator itself hitting the limit is out of scope (it cannot move its own tab): one line to the user.
- `here` runs (subagents in one tab) do not apply: no worker, no usage-limit report.

## The spec sent to a worker must have
- Read its role file (absolute path) and the relevant `notes` part.
- Scope it may edit (folders), parts it must not touch.
- Done criteria; end with a summary + list of changed files.

## Rules
- Workers **do not commit, do not push**. The orchestrator merges / commits when the user says so; the only exception:
  a local commit on the branch of a PASSED part so a dependent part can continue (step 2).
- At most 3 workers in parallel. Work **in the worktree of an idle worker** (fixing review issues, follow-up on that
  same worktree) goes back to it; other parts open a new worker (`modes.md` → Monitoring).
- A worker asks (`ask`) something not derivable from the spec → ask the user, do not decide yourself.
