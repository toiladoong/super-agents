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
