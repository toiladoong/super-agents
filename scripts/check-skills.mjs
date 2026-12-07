// Checks the dev skill still holds the rules the harness relies on: `node scripts/check-skills.mjs [repo root]`.
// release.mjs runs it before releasing; exit 1 lists each broken rule. It reads the text, so it catches a rule deleted
// or reworded away, not an orchestrator that ignores it.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2] ?? join(import.meta.dirname, '..')
const RULES = [
  // [file, pattern, must it be there?, why]
  ['skills/dev/SKILL.md', /no fixed number of rounds/i, false, 'fix rounds must be bounded'],
  ['skills/dev/SKILL.md', /At most 2 fix rounds per part/, true, 'the 2-round limit of the fix loop'],
  ['skills/dev/SKILL.md', /`Vòng sửa` \/ `Fix rounds`\s+table/, true, 'the round count lives in the plan file'],
  ['skills/dev/SKILL.md', /gate-create --task <approval id>/, true, 'plan approval is an Orca gate'],
  ['skills/dev/SKILL.md', /gate-create --task <the part's pass task>/, true, 'escalation after 2 rounds is an Orca gate'],
  ['skills/dev/SKILL.md', /--deps '\["<id>","<id>"\]'/, true, 'dependent parts wait through task --deps'],
  ['skills/dev/SKILL.md', /task-list --ready/, true, 'parts start only from the ready list'],
  ['skills/dev/modes.md', /Three fixes|trying a fourth/i, false, 'the debug fix loop is bounded at 2 too'],
  ['skills/dev/modes.md', /At most 2 fix rounds/, true, 'the debug / review / here fix loops are bounded at 2'],
  ['skills/dev/roles/planner.md', /`Fix rounds`/, true, 'the planner keeps the fix-rounds table'],
  // The learning loop (Lessons): a repeated mistake becomes a machine check, a reviewer miss an eval case, approval first.
  ['skills/dev/SKILL.md', /Seen 2 times or more \(a repeat\):\*\* a rule in words already failed to stop it, so \*\*no line of words alone\*\*/, true, 'a repeated lesson must be a machine check'],
  ['skills/dev/SKILL.md', /A bug the reviewer missed\*\*[\s\S]{0,80}also an \*\*eval case\*\*/, true, 'a reviewer miss comes with an eval case'],
  ['skills/dev/SKILL.md', /gate-create --task\s+<its id>/, true, 'lesson approval is an Orca gate in worker mode'],
  ['skills/dev/SKILL.md', /No file is written, no line\s+added, before that answer/, true, 'nothing is written before the approval'],
]

const broken = RULES.filter(([file, pattern, isRequired]) => pattern.test(readFileSync(join(root, file), 'utf8')) !== isRequired)
for (const [file, pattern, isRequired, why] of broken) {
  console.error(`${file}: ${isRequired ? 'missing' : 'must not contain'} ${pattern} (${why})`)
}
if (broken.length) process.exit(1)
console.log(`skills check: ${RULES.length} rules hold`)
