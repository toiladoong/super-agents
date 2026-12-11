# super-agents

Vietnamese: [README.md](README.md)

A team of agents running in Orca: an **orchestrator** coordinates a **researcher**, **designer**, **planner**, **coder**, **reviewer**, **tester** and **devops**
for one ticket. Which AI / model each role runs on is configured per repo (Claude by default).

## Install
Repo: https://github.com/toiladoong/super-agents. Needs Orca running and Claude Code.

**Quick install** (once per machine), in Claude Code:

```
/plugin marketplace add toiladoong/super-agents
/plugin install super-agents@super-agents
/super-agents:setup
```

`/super-agents:setup` checks and asks before installing what is missing: the **Agent Office** panel in Orca (it opens the
install link; Orca shows its own confirm: **Add catalog** → **Review & Install** → approve the access), Orca's
`orchestration` skill, the Codex plugin when the machine has Codex, and (optional) graphify and the VieNeu-TTS voice of the reply card.

Update: `/plugin marketplace update super-agents` then `/plugin update super-agents@super-agents` (or `/reload-plugins`
in an open session). Orca updates the panel from the catalog by itself (its default); a version that needs more access
asks you to approve again.

### Manual install / notes
- **Claude in Orca:** Orca's Claude profiles share `~/.claude/plugins` (junction). Install **from `~/.claude`**, not
  from an Orca session (if the path is recorded under the Orca profile, the Claude desktop app skips the plugin):

  ```
  # macOS / Linux / Git Bash
  CLAUDE_CONFIG_DIR="$HOME/.claude" claude plugin marketplace add toiladoong/super-agents
  CLAUDE_CONFIG_DIR="$HOME/.claude" claude plugin install super-agents@super-agents
  # Windows PowerShell
  $env:CLAUDE_CONFIG_DIR="$HOME\.claude"; claude plugin marketplace add toiladoong/super-agents; claude plugin install super-agents@super-agents
  ```
- **Agent Office panel:** open `orca://plugins/toiladoong.super-agents-office?catalog=https://github.com/toiladoong/super-agents.git` (PowerShell: `Start-Process "<link>"`, cmd: `start "" "<link>"`, macOS: `open`, Linux: `xdg-open`), or
  `orca plugin install toiladoong/super-agents` (prints a fingerprint the first time, run again with
  `--approve <fingerprint>`).
- **Codex:** `codex plugin marketplace add toiladoong/super-agents` then `codex plugin add super-agents@super-agents`.
  If `~/.agents/skills/dev` is a junction to an old clone, remove it so Codex does not load the skill twice.
- **Orca's orchestration skill:** `orca skills install --skill orchestration`.

## Effort
At the spec step the orchestrator rates the ticket by **size** (files / parts, story points) and **risk** (auth,
payments, data, shared code, a bug with no known cause) and picks each role's effort: small → coder medium, reviewer
low; medium → coder high, reviewer medium; large / risky → coder high, reviewer high; debug / audit / idea research →
high. The effort is in the spec with its reason, approved with it, changed with one line ("coder xhigh"). Auto never goes above `high`: `xhigh` / `max` only when a role fixes that
level or you ask for it. In
**⚙ Team**: an effort box per role ("auto" or a fixed level) and a repo-wide "per ticket / off". Effort needs the
role's model; a reused worker keeps its effort, another level means a new worker.

## Code graph (graphify, optional)
Without [graphify](https://github.com/Graphify-Labs/graphify), the first run's orchestrator (or `/super-agents:setup`) asks
once and, on a yes, installs it (`uv tool install graphifyy`, installing `uv` first if needed) and builds the repo's graph;
`"codeGraph": false` in `.agents/team.json` stops the question. With graphify on the machine, the roles use the
code's call / import graph instead of grep: the reviewer finds what a change touches (`graphify affected`), researchers
ask how parts connect (`query` / `path` / `explain`), the orchestrator checks dependencies between parts, audit splits by
subsystem, debug traces a bug's route. The orchestrator refreshes the graph before handing out work (`graphify update .`);
with none yet it asks you to build one with `graphify extract . --code-only` (parsed locally, nothing sent out). The
graph is a lead, always confirmed by reading the code. Without graphify everything runs as before.

## Rules enforced by hooks
- **Review lock** (`review here`, `audit here`, `debug here`): no file edits until you answer "fix …".
- **Evidence before done:** a Claude coder worker that edited files (with an edit tool or a shell command that writes a file, such as `sed -i`, `>`, `Set-Content`) and ran no build / lint / test after its last edit has its `worker_done --outcome succeeded` (through Bash or PowerShell) refused, with a note to run the checks and paste the results. `orca` commands (e.g. `orca orchestration check`) are not checks, except `orca plugin test | validate`. The report must quote the check command that ran, its result (pass / fail counts or exit code) and the `git diff --stat` summary line ("N files changed"). It goes through with all of that, with `--outcome failed`, or when the report says "no test: …" and gives the `git diff --stat`. A report sent from a file (`--body-file <path>`, `$(cat <path>)`, `Get-Content <path>`) is read and held to the same rules; a file that cannot be read is refused. Workers that are not Claude (Codex, Cursor…) do not load the plugin, so they are not held to it.

## Learning from mistakes
Reviewers and testers note a "lesson" when they meet a *kind* of mistake that one line of repo rule would prevent (not a
one-off slip). At acceptance the orchestrator gathers them, drops those a rule already covers, looks them up in
`.agents/lessons.md` for how often they came up, and proposes **at most 2 lines**, each with the exact rule and the file
it belongs in (AGENTS.md, `.claude/rules/…`, `.agents/skills/…`, `notes` in team.json). A mistake seen 2 times or more
gets no more words: the proposal is a machine check (a test, a lint rule, a hook, a rule in a check script, or an eval
case) with the files it adds or changes; a bug the reviewer missed also gets a reproduction: an eval case when the repo has an eval folder, else a plain test
(an eval case is required only in super-agents' own `evals/`). **Added only on your yes** (a plain question, in every
mode), never committed by it. Every lesson offered (added or declined) is logged in `.agents/lessons.md`, so a declined one
that comes back is offered again with its count.

## Measuring the roles (eval)
The reviewer and skeptic suite (10 review cases, 2 skeptic cases; graders for bugs found, false alarms, `file:line` + a triggering scenario, and the skeptic's labels) and its baseline: [evals/README.md](evals/README.md) (in Vietnamese).

`evals/` holds `claude plugin eval` cases: each is a diff with a seeded bug (or a clean one, for false alarms) run through `/super-agents:review here`, graded on whether the review finds it, runs a reviewer, and leaves the files alone; `plan-here` runs `/super-agents:dev plan here` with a `haiku` planner in team.json, graded on a planner subagent on that model, a plan with real files, testable criteria and pending status, a stop for approval, and no code edits. Run it again after every change to `skills/dev/**`; the score must not drop:

```
claude plugin eval . --scaffold --runs 1 --allow-tools Write,Edit            # the suite, with a no-plugin baseline (~3 USD)
claude plugin eval . --scaffold --case plan-here --runs 1 --ablation none --allow-tools Write,Edit   # one case, plugin only
```

Run it sequentially (no `-j`: parallel runs made the plugin arm fail across the board). Bash inside evals needs WSL2 on Windows, so cases only read files (`changes.diff` + `src/`). Always add `--allow-tools Write,Edit`: without it the harness disables Write / Edit, the "leaves files alone" graders pass without measuring anything, and the planner cannot write its plan. `tool_used` graders count only main-loop calls, not a subagent's. Results go to `evals/results/` (not committed). Run of 2026-12-01 (with Write / Edit, plugin arm only): `plan-here` 2/2; the 5 review cases all find their bug and edit nothing; the lesson grader of `review-time-unit` is still flaky.

Three harder cases (tag `hard`): `review-volume-zero` (a refactor that reads as a rename turns `??` into `||`, so
volume 0 becomes 50), `review-today-utc` ("today" from `toISOString`, wrong from 00:00 to 07:00 Vietnam time) and
`plan-multipart` (a ticket with a shared type, an API and two UI parts; notes let one coder edit `src/shared/`).
Their scaffolds set the role's model in team.json (`sonnet` by default); `scripts/eval-matrix.sh <case> <VAR> <model>…`
runs one case per model (e.g. `scripts/eval-matrix.sh review-volume-zero REVIEWER_MODEL haiku sonnet opus`). Per-model run of 2026-12-01, one run per cell
(cost includes the main tab on opus):

| Case | haiku | sonnet | opus |
|---|---|---|---|
| review-volume-zero (reviewer) | pass, 0.29 USD | pass, 0.36 USD | pass, 0.52 USD |
| review-today-utc (reviewer) | pass, 0.32 USD | pass, 0.43 USD | pass, 0.47 USD |
| plan-multipart (planner) | pass, 0.41 USD | pass, 0.48 USD | – |

Every model found the bug and ordered the parts right; the haiku reviewer found the volume bug unprompted. The sample
is small (one run per cell) and in `here` the main tab (opus) checks the result, so it is not enough to move the
reviewer to haiku; the defaults stay reviewer / tester `sonnet`, planner / researcher `sonnet`, orchestrator / coder
`opus`. v0.16.0 baseline after the fix: 5/5; the no-plugin arm also 5/5 at about a quarter of the cost, so the cases are still easy and harder ones are needed.


**Measuring the reviewer on the repo's own history** (`scripts/mr-bench.mjs`): each case is an old MR that let a real
bug through (a later commit fixed it). The reviewer reviews that MR with no hint, then `sonnet` (fixed, whatever model is measured) judges whether the review
reported the bug (FOUND / PARTIAL / MISSED). A case's snapshot holds two commits only (the parent's tree, then the MR's
diff), so the fix cannot be seen.

```
node scripts/mr-bench.mjs --find <repo> [--since 2026-10-01]              # candidate MR ← fix pairs
node scripts/mr-bench.mjs <repo>/.agents/bench/review-cases.json --runs 2  # measure; --level quick/standard/deep (default standard); --only A,D; --reviewer <another role file>; --keep the snapshots; --rejudge saved reviews
```

Cases file (inside the repo it measures): per case `commit` (the MR's last commit), `sources` (the files it is ported from, if any) and
`bugs` (`fix` + `answer`: what went wrong, seen by the judge only). Each review runs as `claude -p` (on your Claude
plan, about 100–140k tokens a run on sonnet).
## Language
Replies, plans and reports follow `"language": "vi" | "en"` in the repo's `.agents/team.json` (default `vi`; also
selectable in the Team editor). The `/office` pane, the Orca panel and the Team editor follow it too (the panel takes
the focused workspace's; one without `language` follows Orca Settings → Agent Office → Language). Review answers are understood
in both languages (e.g. "sửa 1, 3" / "fix 1, 3", "không sửa" / "skip").

## Usage
| Command (Claude Code) | What it does |
|---|---|
| `/super-agents:dev <ticket> [--research]` | Opens an orchestrator tab: (research, when `--research` is given or the ticket is unclear) → (design, for a UI ticket with no design) → plan (+ a UI / UX section) → you approve → code → review → test → design check → acceptance → you approve |
| `/super-agents:research [here] <question>` | Research only, no code (shortcut for `/super-agents:dev research`) |
| `/super-agents:research [here] idea <idea>` | Is the idea worth investing in / pursuing: 3 researchers gather evidence (need / value, cost / feasibility, alternatives), a skeptic challenges it; verdict **Pursue / Start small / Wait for evidence / Drop** with confidence, an evidence table (source, strong / medium / weak) and the cheapest next step to settle what is unsure. Saved to `.agents/research/<date>-<name>.md`, no code |
| `/super-agents:dev review <ticket> [branch]` | Already-written code: review → fix → test |
| `/super-agents:dev plan [here] <ticket>` | Plan only (research if needed) → you approve → saved to `.agents/plans/<ticket>.md`, no code yet. Then `/super-agents:dev <ticket>` follows this file |
| `/super-agents:review [ticket] [branch]` | Shortcut for the row above: review only (no arguments = uncommitted changes); after it, say "post to the MR" to post the findings table on the MR (needs `glab`) |
| `/super-agents:review here [ticket]` | Compact review in the current tab with a Claude subagent, no Orca tab / worker opened. **File edits are locked** (status bar 🔒) until you answer "sửa 1, 3" / "fix 1, 3" or "sửa hết lỗi chặn" / "fix all blocking"; unlocked for exactly that turn, then locked again |
| `/super-agents:review off` | Turn the lock off manually (or say "xong review" / "done review"). Usually not needed: the lock turns off by itself when the review is done (the `✅ Review xong` / `✅ Review done` line), when you answer "không sửa" / "skip" or "bỏ qua" / "ignore", or when you type another `/…` command |
| `quick` / `standard` / `deep` (added to `dev` / `review`) | Review depth: `quick` checks criteria, logic and rules (and port parity when there are source files); `standard` adds the list-then-ask lifecycle step; `deep` adds `git log -L` history, similar code in the repo and a diff-only reviewer. None → the orchestrator picks by size and risk (risky or an MR review → `deep`) |
| `env <name\|url>` (added to `dev` / `review`) | The tester tests a real environment (e.g. a staging / production web domain) instead of a local build. Set the domains in ⚙ Team → **Test environments (env)** of the Agent Office panel (written to `environments` in `.agents/team.json`: `{ "develop": "https://…", "staging": "https://…", "production": "https://…" }`), each environment's test accounts in the rules (`notes`); call it with `env develop`, e.g. `/super-agents:review <ticket> env develop`. The tester first checks the environment runs the build under test; test accounts only, no payments / deleting / changing real data, production is look-only |
| `/super-agents:audit [here] [folder …]` | Quality audit of the whole repo (or folders): bugs, security, what breaks under load, risky code without tests, slow paths, what to delete / merge / split. Up to 3 reviewers split it (Claude with ponytail runs `/ponytail:ponytail-audit` first), a skeptic checks the blocking ones; the report goes to `.agents/audits/<date>-<name>.md` and asks what to fix, fixing nothing itself. Shortcut for `/super-agents:dev audit`; `here` runs in this tab and locks the edit tools like `review here` |
| `/super-agents:design [here] system \| <ticket>` | The designer owns UI / UX. `system`: draws the design system out of the code (tokens, component catalog, inconsistencies) into `.agents/design/system.md` + `tokens.json`. A ticket: designs every screen and state (loading, empty, error, long text), the flow, the way back, focus / D-pad, using only the design system's tokens / components; in Figma when `design.figma` is set, else `<plan>.design.html` next to the plan file. Stops for your approval, no code. Shortcut of `/super-agents:dev design`. In `/dev`, a UI ticket with no design gets this step on its own, plus a UI / UX section in the plan and a design check of the tester's screenshots; `no-design` skips it |
| `/super-agents:ops setup | deploy <env> | check [env]` | Devops owns the environments: sets up what is missing (Dockerfile, compose, Caddy with free HTTPS, `deploy.sh` / `rollback.sh`, Telegram alerts; on a VPS: Docker, firewall, ssh by key only), deploys client side (rsync, symlink switch) or server side (image over `docker save | zstd | ssh`, zero-downtime blue-green), rolls back, checks health / security / alerts. A **hook blocks** every deploy, rollback and server change until you yourself type "deploy <env>" / "rollback <env>" / "setup <env>" in that tab, for that turn only. Shortcut of `/super-agents:dev ops` |
| `/super-agents:debug [here] <bug / ticket>` | Methodical bug fixing: reproduce + collect logs → up to 3 hypotheses, one researcher each → the root cause (`file:line`, evidence) → **you approve** → the coder writes a failing test first, then fixes → review, test. At most 2 fix rounds, then stop and ask. `here` locks the edit tools until you answer "fix …" |
| `/super-agents:dev status` | Table of workers busy / idle / waiting |
| `/super-agents:setup` | Installs what this machine still lacks (the Agent Office panel in Orca, the orchestration skill, the Codex plugin; optionally graphify and the VieNeu-TTS voice), asking before each step |

During a `here` review, the suggestion after each turn (Orca chat box and Claude Code prompt box) is the next answer: after a review turn it is **"sửa hết lỗi chặn"** / **"fix all blocking"**, after a fix turn it is
**"xong review"** / **"done review"**; press **Tab** (or →) to take it, edit if needed (e.g. "sửa 1, 3" / "fix 1, 3") then send.

The orchestrator stops to ask the user at 2 points: spec approval, and acceptance before merging / committing. Workers don't commit.

## Per-repo configuration
Copy `skills/dev/team.default.json` to `<repo>/.agents/team.json` then edit:

```json
{
  "roles": {
    "orchestrator": { "agent": "claude", "model": "opus" },
    "reviewer": { "agent": "codex", "role": ".agents/roles/my-reviewer.md" },
    "coder": { "agent": "claude", "fallback": [{ "agent": "antigravity" }], "fallbackAsk": false }
  },
  "notes": ["Thư mục shared/ dùng chung: chỉ một coder sửa.", "Dev server :3000 chỉ tester dùng."]
}
```

- `agent`: Orca agent id. `model`: optional, the model name for that AI (when changing the agent, change / remove the model). Orca only accepts
  `--model` for Claude, Codex, Cursor, Antigravity, Grok, Muse (and OpenCode); other AIs run the model in their own config.
- `role`: the repo's own role file; empty = the default role in `skills/dev/roles/`.
- `fallback` (optional): the role's backup AIs, tried in order, when its worker hits a usage limit (Orca reports `usageLimitReached`).
  The orchestrator stops the worker (`worker-stop`) and reruns the task on the backup in the same workspace
  (`worker-start --task … --retry-of …`), keeping the unfinished code. `"fallback": []` = no backup, ask you. A role
  without one follows the top-level `fallback` map (agent → list) of `.agents/team.json`, else of `team.default.json`:
  `claude` → `antigravity`; other AIs have no default backup (the orchestrator asks you). A backup not installed on
  the host, or also out of usage → the next one; the list used up → it asks you and leaves the old worker running. Every move is logged in the plan file. An orchestrator on the same Claude account as its workers usually
  runs out at the same time; for the fallback to help, consider running the orchestrator on another AI / account.
  The first layer should be Orca: turn on "Switch accounts automatically" in Orca Settings and add accounts (`orca
  account add`), so a worker out of usage moves to another account of the same AI and continues (same model, nothing
  for the orchestrator to do); `fallback` is the next layer, once every account of that AI is out.
- `fallbackAsk` (optional): `true` = ask you before moving, `false` = move at once. By default it asks first for the
  reviewer / skeptic (the review's eval numbers and trust change with the AI), planner and devops, and moves at once for
  the coder, tester, researcher and designer; a role unset in both files asks first. Worker mode only; not the orchestrator's own limit, not `here` runs.
- `planner`: writes the plan into `.agents/plans/<name>.md`; the orchestrator reads the ticket, hands it to the planner,
  then checks the plan (requirements covered, files real, what runs in parallel) before you approve it. To spend less,
  give the planner a lighter model (`sonnet`, `haiku` for small tickets) and keep the orchestrator on a strong one.
- `notes`: the repo's own rules; the orchestrator copies them into the worker's spec.
- `design` (optional): `{ "system": ".agents/design/system.md", "figma": "<Figma file link>" }` — the repo's design system (a token / docs file or a Figma library) and the Figma file the designer may draw a ticket's design in. Empty → the designer looks for the design system in the repo and designs tickets as an HTML mockup.
- `ops` (optional): the environments devops sets up and deploys, e.g. `{ "targets": { "production": { "host": "deploy@<ip>", "path": "/opt/<app>", "domain": "example.com", "mode": "server", "method": "save-ssh", "zeroDowntime": "blue-green" } }, "infraFiles": ["Dockerfile", "docker-compose.yml", "Caddyfile"] }`. `mode`: `static` (client side) / `server` (SSR). `method`: `save-ssh` / `registry` / `rsync`. `zeroDowntime`: `blue-green` / `retry` / `off`. No secrets here: they stay in the server's `.env`. `/ops setup` fills it in.
- `reviewRules` (optional): review rules per path, glob → rule files, e.g. `{ "web/**": [".agents/skills/web/SKILL.md"] }`;
  each reviewer gets only the rule files matching the files it reviews. `"**": [".agents/review-precedents.md"]` is the
  **precedents** file: one line per past bug that read as fine at first, read in every review; the reviewer's lessons propose additions.

With the [ponytail](https://github.com/dietrichgebert/ponytail) plugin, the reviewer runs `/ponytail:ponytail-review` and the orchestrator
runs `/ponytail:ponytail-debt` at acceptance.

## Agent Office (Orca plugin, optional): office panel + visual team.json editing
The `office/` panel: a pixel office in Orca's right sidebar, each agent is an employee at a desk. Shirt color by role,
letter on the shirt chest (O orchestrator, RS researcher, P planner, C coder, RV reviewer, S skeptic, T tester, D designer, DO devops);
(read from the tab name: `coder · …`), hair by AI; typing = working, raised hand + "!" = needs you, "…" + coffee cup = waiting,
"✓" = done (leaves the desk after 10 minutes). Hover over a desk to see the name, role, status, time.

**Reply card:** click a desk to see that agent's last reply (in full, the worker reads it with `orca agent read`),
**⧉ Copy** it, and **🔊 Read** it aloud when [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) is installed (optional:
`/super-agents:setup` offers to install it into `~/.super-agents/vieneu`; without it the card has no 🔊). On the first 🔊
the worker starts the VieNeu server (`uv run python -m apps.openai_speech`, port 8000; the first start loads the model
for 1–2 minutes) and stops it when Orca closes. Code blocks, tables and links are dropped and the text is cut by
sentence: a short first chunk is heard within seconds, the next one is made while the current one plays. Pick the voice
in **⚙ Team** → **Voice** (`"voice": { "name": "Mai Anh" }` in team.json, Hải Đăng by default). The text only goes to the server on this machine (`127.0.0.1:8000`); no other address can be set. To remove it, delete `~/.super-agents/vieneu`.

**Pet corner** under the office: keep a dog / cat / mouse / bird (feed it, fill its water; hungry or thirsty, it waits by
the bowl; a bowl empty for a day and it runs away) and a plant (cactus, sunflower, pothos, rose: water it to grow it up to flowering; a day without water wilts
it, three days kill it). Choosing or switching a pet / plant is free (bowls and soil stay as they are); only after a pet ran away / a plant died does the next one cost coins (mouse 20, bird 30, cat 40, dog 50; cactus 10, pothos 15, sunflower 20, rose 30). Feeding 5, water bowl 2, watering 1 coin; each worker task finished in Orca +10, a whole ticket done (every task of its Run) +30 more;
you start with 30. 📅 Check in once a day for 10 coins, 5 more for each day in a row (up to 50 a day); a missed day starts the streak over. The pet, plant and wallet live in the plugin's own storage (`storage:own`).

```
orca plugin install toiladoong/super-agents                          # prints the fingerprint to approve
orca plugin install toiladoong/super-agents --approve <fingerprint>
orca plugin open toiladoong.super-agents-office    # a dev load: local.super-agents-office
```

**Visual team editing:** click the **⚙ Team** button on the Agent Office panel (opens `.agents/team.json` of the open workspace; a repo without one gets it created from the plugin's `team.default.json`, not committed), or open `.agents/team.json` (or `team.default.json`) in Orca, choose **Team** on the toggle
next to Source. One row per role (employee preview, AI, model, role file); the `notes` rules can be edited / added / removed.
AI and model are picked from lists; model has suggestions per AI (Claude: opus / sonnet / haiku; Codex: gpt-6.2-sol,
gpt-6.2-astra, gpt-6-astra, gpt-6.1-terra, gpt-6-luna; OpenCode: `provider/model`) and a "type another name…" item.
For AIs without a suggestion list (Antigravity, Cursor), choose "default" or enter a name. Changing the AI clears the old model.
Other keys in the file (such as `_comment`) are kept as-is.

Orca installs the newest `vX.Y.Z` tag (else the default branch) and stays on it; run the install again to update.
While changing the plugin, load the clone itself: `orca plugin dev load <clone folder>` (`orca-plugin.json` at the repo
root, code in `office/`). Releasing (the Claude, Codex and Orca plugins share one version): `node scripts/release.mjs <x.y.z>` sets the version
of all three, commits, tags, adds that release to `orca-catalog.json` (the catalog the install link reads) and pushes.

Logic checks: open `office/panel/agents.check.html`, `office/panel/pets.check.html` and
`office/panel/reply.check.html`, `office/team-editor/editor.check.html` in a browser; the page title must be `PASS`;
worker tests: `cd office && orca plugin test .` (not the repo root: `tests/` holds the Claude Code tests).

Permissions: the sandboxed panel reads agent state (`agent:read`); a small worker (`worker/main.ts`) lets the ⚙ Team button open the file, needs
`workspace:read` + `workspace:write` and runs as a `trusted-worker` (Orca asks for approval on load). Shows agents of every workspace, the desk name is the session name (the worker reads `orca worktree ps`, refreshed every 3 seconds).

## Office in Claude Code: `/office`
The plugin also has a Claude Code mod: type `/office` to open the **Agent Office** pane next to the transcript. The desktop app, VS Code and
the Claude mobile app draw the pixel office (animated SVG); the terminal shows a text list.

The desks are **the agents of that Claude Code session itself**: the main session (working while a turn runs, waiting when the turn is done) and every
subagent / teammate it calls (`$.agent.list()`: running → typing, waiting / idle → "…", done / error → "✓"). When Claude Code
asks you to approve a tool, that agent raises its hand "!". Hover over a desk to see the description, agent type, last tool called. The role (shirt color) comes
from the first word of the description (`coder · …`) or from the agent type (`web-tester` → tester). Orca is not needed; Orca's agents are shown in the
Agent Office panel in Orca. The **Guide** button under the office opens an explanation of the symbols, shirt / hair colors and usage (both the
`/office` pane and the panel in Orca).

Code is in `hooks/` (`register.tsx`, `agents.ts`, `office-svg.ts`), types in `types/`, tests in `tests/`:
`claude plugin validate .` and `claude plugin test .`. The skill's harness rules (at most 2 fix rounds, approval as a plain question, Orca deps only for sequential parts): `node scripts/check-skills.mjs`, which `release.mjs` runs before releasing.

When you add or change a command, update both guides, each in vi + en: `hooks/help.ts` (the `/office` pane) and
`office/shared/i18n.js` (the Orca panel), plus the command tables in `README.md` / `README.en.md`.
