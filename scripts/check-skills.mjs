// Checks the dev skill still holds the rules the harness relies on: `node scripts/check-skills.mjs [repo root]`.
// release.mjs runs it before releasing; exit 1 lists each broken rule. It reads the text, so it catches a rule deleted
// or reworded away, not an orchestrator that ignores it.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2] ?? join(import.meta.dirname, '..')
// Every text an orchestrator or a person follows: the dev skill, its modes and roles, the shortcut skills, the READMEs.
const ALL_TEXTS = [
  'skills/dev/modes.md',
  ...readdirSync(join(root, 'skills/dev/roles')).filter((file) => file.endsWith('.md')).map((file) => `skills/dev/roles/${file}`),
  ...readdirSync(join(root, 'skills'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `skills/${entry.name}/SKILL.md`),
  'README.md',
  'README.en.md',
]
const RULES = [
  // [file, pattern, must it be there?, why]
  ['skills/dev/SKILL.md', /no fixed number of rounds/i, false, 'fix rounds must be bounded'],
  ['skills/dev/SKILL.md', /At most 2 fix rounds per part/, true, 'the 2-round limit of the fix loop'],
  ['skills/dev/SKILL.md', /`Vòng sửa` \/ `Fix rounds`\s+table/, true, 'the round count lives in the plan file'],
  // Stops are plain questions to the user; Orca runs and tasks only for sequential parts.
  ...ALL_TEXTS.map((file) => [file, /gate-create|gate-resolve|orchestration gate\b|`approval ·|`lessons ·/, false, 'no Orca gate or approval / lessons task']),
  ['skills/dev/roles/orchestrator.md', /Orca gate/, false, 'the orchestrator stops with plain questions'],
  ['skills/dev/SKILL.md', /\*\*Plan approval:\*\* ask the user a plain question/, true, 'plan approval is a plain question'],
  ['skills/dev/SKILL.md', /No coder starts before the user approves/, true, 'no coder before the plan is approved'],
  ['skills/dev/SKILL.md', /\*\*Escalation after 2 fix rounds:\*\* a plain question/, true, 'escalation after 2 rounds is a plain question'],
  ['skills/dev/SKILL.md', /\*\*Parts that wait on nothing\*\*[\s\S]{0,200}worker-start --task-title "coder ·[^`]*--spec-file[^`]*`: no run, no task/, true, 'independent parts start directly, no run or task'],
  ['skills/dev/SKILL.md', /\*\*Sequential parts\*\*[\s\S]{0,400}--deps '\["<id>","<id>"\]'/, true, 'task --deps only for sequential parts'],
  ['skills/dev/SKILL.md', /task-list --ready/, true, 'sequential parts start only from the ready list'],
  ['skills/dev/modes.md', /Three fixes|trying a fourth/i, false, 'the debug fix loop is bounded at 2 too'],
  ['skills/dev/modes.md', /At most 2 fix rounds/, true, 'the debug / review / here fix loops are bounded at 2'],
  ['skills/dev/roles/planner.md', /`Fix rounds`/, true, 'the planner keeps the fix-rounds table'],
  // The learning loop (Lessons): a repeated mistake becomes a machine check, a reviewer miss an eval case, approval first.
  ['skills/dev/SKILL.md', /Seen 2 times or more \(a repeat\):\*\* a rule in words already failed to stop it, so \*\*no line of words alone\*\*/, true, 'a repeated lesson must be a machine check'],
  ['skills/dev/SKILL.md', /A bug the reviewer missed\*\*[\s\S]{0,80}\*\*eval case\*\* that\s+reproduces it is required only in super-agents' `evals\/`/, true, 'an eval case is required only for super-agents\' own reviewer misses'],
  ['skills/dev/SKILL.md', /In\s+the user's repo it is optional: the repo has an eval folder → propose an eval case there; none → propose a plain\s+test/, true, 'in the user\'s repo: eval case if it has evals, else a plain test'],
  ['skills/dev/SKILL.md', /\*\*Approval before writing anything:\*\* a plain question/, true, 'lesson approval is a plain question'],
  ['skills/dev/SKILL.md', /No file is written, no line\s+added, before that answer/, true, 'nothing is written before the approval'],
  ['skills/dev/SKILL.md', /\*\*self-built diff\*\* of the same kind of bug: never copy the project's code, ticket key/, true, 'eval cases are self-built, nothing of the user\'s project'],
  // Usage limit: a worker out of usage moves to the role's fallback AI in the same workspace; key steps ask first.
  ['skills/dev/SKILL.md', /## Usage limit[^#]*worker-stop --dispatch[^#]*--task <taskId> --retry-of <dispatchId>/, true, 'a worker out of usage is stopped and retried on the fallback in its workspace'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*\*\*ask first\*\* for `reviewer` and\s+`skeptic`[^#]*`planner`[^#]*`devops`/, true, 'reviewer / skeptic / planner / devops ask before a fallback'],
  ['skills/dev/team.default.json', /"fallback":\s*\{\s*"claude":\s*\[\s*\{\s*"agent":\s*"antigravity"/, true, 'default fallback claude → antigravity'],
  ...['reviewer', 'planner', 'devops'].map((role) => ['skills/dev/team.default.json', new RegExp(`"${role}":\\s*\\{[^}]*"fallbackAsk":\\s*true`), true, `${role} asks before a fallback by default`]),
  ...['coder', 'tester', 'researcher', 'designer'].map((role) => ['skills/dev/team.default.json', new RegExp(`"${role}":\\s*\\{[^}]*"fallbackAsk":\\s*false`), true, `${role} moves to its fallback at once by default`]),
  ['skills/dev/SKILL.md', /## Usage limit[^#]*worker-show --dispatch <dispatchId>[^#]*`activity=working`, or `lastActivity` later than `continuesAt`[^#]*do not move it/, true, 'a worker Orca already continued is not moved'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*`alreadySettled`[^#]*`succeeded` → read its result, do not move;\s+`abandoned` → ask the user;[^#]*worker-release --dispatch <dispatchId>[^#]*`release_unknown` \/ `retained` → ask the user/, true, 'an already-settled worker is released before the fallback starts'],
  ['skills/dev/SKILL.md', /## Usage limit \(worker mode\)\s+\*\*First layer: Orca's own account switch\.\*\*[^#]*"Switch accounts automatically"[^#]*gets \*\*no\*\* usage-limit\s+report[^#]*Do nothing:\s+no fallback, no `Fallbacks` line[^#]*\*\*Second layer: the role's fallback AI\*\*, only when Orca did not continue it/, true, 'Orca\'s own account switch comes before the fallback AI'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*a `continuesAt` within 15 minutes[^#]*let Orca continue it/, true, 'a continue coming soon is left to Orca'],
  ['README.md', /bật "Switch accounts automatically" trong Orca Settings[\s\S]*?`fallback` là lớp sau/, true, 'README: account switching first, fallback after'],
  ['README.en.md', /turn on "Switch accounts automatically" in Orca Settings[\s\S]*?`fallback` is the next layer/, true, 'README: account switching first, fallback after'],
  ['skills/dev/SKILL.md', /also for a worker already failed: it keeps Orca/, false, 'worker-stop on a settled worker changes nothing'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*\*\*Pick the fallback before stopping anything:\*\* `orca agent installed --json`[^#]*None left →\s+ask the user and do not stop the old worker[^#]*\*\*Stop:\*\*/, true, 'the fallback is checked installed before the old worker stops'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*sharing the usage limit with it \(Orca's rule: an agent that runs the\s+same CLI process[^#]*is skipped/, true, 'a fallback sharing the old agent\'s usage limit is skipped'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*still before the stop,\s+keep the old worker's latest status: `orca orchestration worker-read --dispatch <dispatchId>`[^#]*\*\*Stop:\*\*/, true, 'the latest status is read before the old worker stops'],
  ['skills/dev/SKILL.md', /do not try further/, false, 'a fallback out of usage moves on to the next entry'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*\*\*The fallback also hits the limit\*\* \(or is not installed\) → the next entry/, true, 'a fallback out of usage moves on to the next entry'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*\*\*Hand over\*\*[^#]*orca orchestration send --to dispatch:<new dispatchId> --type handoff[^#]*git status, git diff[^#]*do not revert/, true, 'the new worker gets the continue-not-restart note by handoff'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*\*\*Hand over\*\* \(Orca has no CLI for its chat "Hand off to another agent"; this is its "Latest status" mode[^#]*<the old worker's latest status, a short summary>[^#]*never the whole transcript/, true, 'the handoff carries the latest status, not the transcript'],
  ['README.md', /Dự phòng cũng hết giới hạn → hỏi bạn\./, false, 'a backup out of usage moves on to the next one'],
  ['README.md', /chưa cài trên máy hoặc cũng hết giới hạn → sang mục kế\s+tiếp/, true, 'a backup out of usage or not installed moves on'],
  ['README.en.md', /not installed on\s+the host, or also out of usage → the next one/, true, 'a backup out of usage or not installed moves on'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*Orca\s+will continue it by itself at <continuesAt>/, true, 'the ask-first question names when Orca continues by itself'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*`stop_unknown` or any other error → ask the user\s+and start nothing/, true, 'no fallback start unless the old worker is proven stopped'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*pass the fallback entry's\s+`--model`[^#]*never one of the old AI's models/, true, 'an agent switch passes the fallback\'s model, never the old AI\'s'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*not an `escalation` message type/, true, 'the usage limit comes as an error report, not an escalation'],
  ['skills/dev/SKILL.md', /## Usage limit[^#]*add it to that question, not a second one/, true, 'one pending question at a time'],
  ['skills/dev/SKILL.md', /`"fallback": \[\]` → no fallback, ask the user/, true, 'an empty fallback list means ask the user'],
  ['skills/dev/SKILL.md', /`fallback`\s+map \(agent → list\) of the repo's `\.agents\/team\.json`, else of `team\.default\.json`/, true, 'the repo\'s fallback map comes before the default'],
  ['skills/dev/SKILL.md', /An entry with the role's own agent is skipped/, true, 'a fallback on the role\'s own agent is skipped'],
  ['skills/dev/SKILL.md', /unset\s+there too \(a role the repo added\) → ask first/, true, 'a role with no fallbackAsk anywhere asks first'],
  ['README.md', /Orchestrator dùng chung tài khoản claude với worker thì thường hết giới hạn cùng lúc/, true, 'warn that a shared account runs out together'],
  ['README.en.md', /An orchestrator on the same Claude account as its workers usually\s+runs out at the same time/, true, 'warn that a shared account runs out together'],
  // No real ticket key of a project (ABC-123 is the neutral example; standards such as UTF-8 / ISO-8601 are not keys).
  ...[
    ...ALL_TEXTS,
    ...readdirSync(join(root, 'evals'), { recursive: true }).map((file) => `evals/${file.replaceAll('\\', '/')}`)
      .filter((file) => !file.startsWith('evals/results/') && /\.(md|sh|yaml)$/.test(file)),
  ].map((file) => [file, /\b(?!(?:ABC|UTF|ISO|SHA|RFC|ES|WCAG|UTC|GMT|TLS|HTTP)-)[A-Z][A-Z0-9]+-\d+\b/, false, 'no project ticket key (use ABC-123)']),
]

const broken = RULES.filter(([file, pattern, isRequired]) => pattern.test(readFileSync(join(root, file), 'utf8')) !== isRequired)
for (const [file, pattern, isRequired, why] of broken) {
  console.error(`${file}: ${isRequired ? 'missing' : 'must not contain'} ${pattern} (${why})`)
}
if (broken.length) process.exit(1)
console.log(`skills check: ${RULES.length} rules hold`)
