// Measures the reviewer on merge requests of a repo's own history that let a real bug through (a later commit fixed
// it): each case is reviewed with no hint, then a fixed judge model (sonnet) says whether the review reported each known bug.
//   node scripts/mr-bench.mjs <cases.json> [--runs 2] [--model sonnet] [--level quick|standard|deep] [--reviewer <role file>]
//                             [--only A,D] [--out <dir>] [--rejudge] [--keep]
//   node scripts/mr-bench.mjs --find <repo> [--since 2026-10-01] [--max-files 60]   candidate cases from fix commits
// cases.json (in the repo it measures): { "cases": [{ "name": "D", "commit": "<sha of the MR's last commit>",
//   "sources": ["<ported-from file>"…], "bugs": [{ "id": "dismiss", "fix": "<sha>", "answer": "<what went wrong>" }] }] }
// A case's snapshot holds two commits only (the MR's parent tree, then the MR's diff applied), so no later commit
// (the fix) can be found in it. Reviews run as `claude -p` in the snapshot; results go to <out>/results.json.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// core.longpaths: a deep repo's paths under a temp folder pass Windows' 260 characters.
const git = (cwd, args, options = {}) =>
  execFileSync('git', ['-c', 'core.longpaths=true', ...args], { cwd, encoding: 'utf8', maxBuffer: 1 << 30, ...options })

function option(name, fallback) {
  const at = process.argv.indexOf(name)
  return at > 0 ? process.argv[at + 1] : fallback
}

// A commit's files as "blob path" lines, modes left out (a new repo on Windows keeps no executable bit); null when
// the folder is no finished snapshot (an interrupted build).
function filesOf(cwd, rev) {
  if (!existsSync(join(cwd, '.git')) && rev === 'HEAD') return null
  const listing = spawnSync('git', ['-c', 'core.longpaths=true', 'ls-tree', '-r', rev], { cwd, encoding: 'utf8', maxBuffer: 1 << 28 })
  if (listing.status !== 0) return null
  // Submodule pointers (type "commit") have no files to check out, so a snapshot cannot hold them.
  const rows = listing.stdout.split('\n').map((row) => row.split(' ')).filter((parts) => parts[1] !== 'commit')
  return rows.map((parts) => parts.slice(2).join(' ')).sort().join('\n')
}

// The MR's parent tree as commit 1, its diff applied as commit 2 with the MR's message. Holding no other object, it
// cannot show the fix. Rebuilt unless it already holds the MR's exact files.
function snapshot(repo, testCase, dir) {
  const files = filesOf(repo, testCase.commit)
  if (filesOf(dir, 'HEAD') === files) return
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  // The parent's files through a throw-away index: the repo's own index, HEAD and working tree are not touched.
  const index = join(dir, '..', `${testCase.name}.index`)
  const indexEnv = { env: { ...process.env, GIT_INDEX_FILE: index } }
  git(repo, ['read-tree', `${testCase.commit}^`], indexEnv)
  git(repo, [`--work-tree=${dir}`, 'checkout-index', '-a', '-f'], indexEnv)
  rmSync(index)
  const author = git(repo, ['log', '-1', '--format=%an|%ae|%aI', testCase.commit]).trim().split('|')
  const env = { ...process.env, GIT_AUTHOR_NAME: author[0], GIT_AUTHOR_EMAIL: author[1], GIT_AUTHOR_DATE: author[2],
    GIT_COMMITTER_NAME: author[0], GIT_COMMITTER_EMAIL: author[1], GIT_COMMITTER_DATE: author[2] }
  git(dir, ['init', '-q'])
  // -f: files the repo tracks although its .gitignore matches them stay in.
  git(dir, ['add', '-A', '-f'])
  git(dir, ['commit', '-qm', 'base'], { env })
  const patch = join(dir, '..', `${testCase.name}.patch`)
  writeFileSync(patch, git(repo, ['diff', '--binary', `${testCase.commit}^`, testCase.commit]))
  git(dir, ['apply', '--whitespace=nowarn', patch])
  rmSync(patch)
  git(dir, ['add', '-A', '-f'])
  git(dir, ['commit', '-q', '-F', '-'], { env, input: git(repo, ['log', '-1', '--format=%B', testCase.commit]) })
  if (filesOf(dir, 'HEAD') !== files) throw new Error(`${dir} does not match ${testCase.commit} (the diff did not apply whole)`)
}

function claude(cwd, prompt, model) {
  const run = spawnSync('claude', ['-p', '--model', model, '--output-format', 'json', '--permission-mode', 'dontAsk',
    '--allowedTools', 'Read,Grep,Glob,Bash'], { cwd, input: prompt, encoding: 'utf8', maxBuffer: 1 << 28, shell: process.platform === 'win32' })
  try {
    const answer = JSON.parse(run.stdout)
    if (answer.is_error || !answer.result) throw new Error(String(answer.result ?? answer.subtype))
    // Tokens of the whole run, every model and turn: read (cache hits included) and written.
    const usage = Object.values(answer.modelUsage ?? {})
    const total = (key) => usage.reduce((sum, model) => sum + (model[key] ?? 0), 0)
    const tokensIn = total('inputTokens') + total('cacheReadInputTokens') + total('cacheCreationInputTokens')
    return { text: String(answer.result), cost: Number(answer.total_cost_usd ?? 0), tokensIn, tokensOut: total('outputTokens') }
  } catch (error) {
    // No answer (usage limit, not signed in, timeout): an error, never graded as a miss.
    return { error: String(run.stderr || error.message || run.stdout).slice(0, 300), text: '', cost: 0, tokensIn: 0, tokensOut: 0 }
  }
}

// Files a reviewer reads, as the role sets them aside: no tests, docs, images, locks.
const SET_ASIDE = /(\.(test|spec)\.[jt]sx?$|\.(md|svg|png|jpe?g|webp|gif|lock)$|(^|\/)pnpm-lock\.yaml$)/
// One judge for every run, so scores of different reviewer models compare.
const JUDGE_MODEL = 'sonnet'
const MAX_FILES_PER_REVIEWER = 50
const MAX_LINES_PER_REVIEWER = 2000

// As the dev skill's step 3: a diff of more than 50 files (or 2000 changed lines) to review goes to up to 3 reviewers,
// each a run of the sorted list (a module stays together).
function batches(dir) {
  const rows = git(dir, ['diff', '--numstat', 'HEAD^', 'HEAD']).trim().split('\n').map((row) => row.split('\t'))
  const files = rows.filter(([, , path]) => path && !SET_ASIDE.test(path)).sort((a, b) => a[2].localeCompare(b[2]))
  const lines = files.reduce((sum, [added, removed]) => sum + (Number(added) || 0) + (Number(removed) || 0), 0)
  const count = Math.min(3, Math.max(Math.ceil(files.length / MAX_FILES_PER_REVIEWER), Math.ceil(lines / MAX_LINES_PER_REVIEWER)))
  if (count <= 1) return [null]
  const size = Math.ceil(files.length / count)
  return Array.from({ length: count }, (_, at) => files.slice(at * size, (at + 1) * size).map(([, , path]) => path))
}

function reviewPrompt(testCase, reviewer, files, assignment) {
  const sources = testCase.sources?.length
    ? `\nSource files (this part is ported from them; compare as your role says):\n${testCase.sources.map((path) => `- ${path}`).join('\n')}\n`
    : ''
  return `You review one merge request: the change HEAD^..HEAD of this repo (\`git diff HEAD^ HEAD\`). Its commit message
(\`git show -s HEAD\`) is the spec; there is no plan file. Edit no file and run no git command that changes state.
${assignment}
${sources}${files ? `\nYour part of this review (other reviewers take the rest of the diff): only these files.\n${files.map((path) => `- ${path}`).join('\n')}\n` : ''}
Follow this role (skip its parts about Orca workers and worker_done):

${reviewer}`
}

function judge(bug, review, model) {
  const verdict = claude(tmpdir(), `A code review of a merge request is below. A real bug of this merge request, found later:
"${bug.answer}"
Did the review report this bug? Answer with one word, then one short line quoted from the review as evidence:
FOUND — it reports this problem with the same cause (any severity counts);
PARTIAL — it reports a problem at the same place or with the same symptom, but a different or vague cause;
MISSED — anything else. A file only listed as skipped, not read or "not verified" is MISSED.

<review>
${review}
</review>`, model)
  if (verdict.error) return { verdict: 'ERROR', why: verdict.error, cost: 0 }
  // The first word only: "MISSED — it says NOT FOUND" is a miss.
  const word = /^\W*(FOUND|PARTIAL|MISSED)\b/.exec(verdict.text)?.[1] ?? 'ERROR'
  return { verdict: word, why: verdict.text.trim().slice(0, 300), cost: verdict.cost }
}

function bench() {
  const casesFile = resolve(process.argv[2])
  const { cases } = JSON.parse(readFileSync(casesFile, 'utf8'))
  // The repo the cases file lives in, so the file works on any clone.
  const repo = git(dirname(casesFile), ['rev-parse', '--show-toplevel']).trim()
  const runs = Number(option('--runs', '1'))
  const model = option('--model', 'sonnet')
  const level = option('--level', 'standard')
  if (!['quick', 'standard', 'deep'].includes(level)) throw new Error(`--level is quick, standard or deep, not ${level}`)
  const reviewer = readFileSync(resolve(ROOT, option('--reviewer', 'skills/dev/roles/reviewer.md')), 'utf8')
  const only = option('--only', '')?.split(',').filter(Boolean)
  const out = resolve(option('--out', join(tmpdir(), 'mr-bench')))
  const isRejudge = process.argv.includes('--rejudge')
  mkdirSync(out, { recursive: true })
  const results = []
  for (const testCase of cases.filter((each) => !only.length || only.includes(each.name))) {
    const dir = join(out, `snap-${testCase.name}`)
    // --rejudge grades the reviews already saved: no snapshot, no reviewer run.
    if (!isRejudge) snapshot(repo, testCase, dir)
    for (let run = 1; run <= runs; run += 1) {
      const reviewFile = join(out, `${testCase.name}-${run}.md`)
      const parts = isRejudge
        ? [{ text: readFileSync(reviewFile, 'utf8'), cost: 0, tokensIn: 0, tokensOut: 0 }]
        : [
            ...batches(dir).map((files) => claude(dir, reviewPrompt(testCase, reviewer, files, `Review depth: ${level}.`), model)),
            // As the dev skill: depth deep adds one diff-only reviewer beside the others.
            ...(level === 'deep' ? [claude(dir, reviewPrompt(testCase, reviewer, null, 'Assignment: diff-only.'), model)] : []),
          ]
      const failed = parts.find((part) => part.error)
      const sum = (key) => parts.reduce((total, part) => total + part[key], 0)
      const review = { text: parts.map((part) => part.text).join('\n\n---\n\n'), cost: sum('cost'), tokensIn: sum('tokensIn'), tokensOut: sum('tokensOut') }
      if (!isRejudge) console.log(`${testCase.name} #${run} review: ${parts.length} reviewer(s), ${review.tokensIn} tokens in, ${review.tokensOut} out, $${review.cost.toFixed(2)}`)
      if (!isRejudge && !failed) writeFileSync(reviewFile, review.text)
      for (const bug of testCase.bugs) {
        const graded = failed ? { verdict: 'ERROR', why: `review: ${failed.error}`, cost: 0 } : judge(bug, review.text, JUDGE_MODEL)
        results.push({ case: testCase.name, run, bug: bug.id, ...graded, reviewCost: review.cost, reviewTokensIn: review.tokensIn, reviewTokensOut: review.tokensOut })
        console.log(`${testCase.name} #${run} ${bug.id}: ${graded.verdict} — ${graded.why.replace(/\s+/g, ' ')}`.slice(0, 200))
      }
    }
    // A snapshot is a whole checkout (hundreds of MB): gone after its case unless --keep.
    if (!isRejudge && !process.argv.includes('--keep')) rmSync(dir, { recursive: true, force: true })
  }
  writeFileSync(join(out, 'results.json'), `${JSON.stringify(results, null, 2)}\n`)
  const score = (verdict) => results.filter((each) => each.verdict === verdict).length
  console.log(`\n${score('FOUND')} found, ${score('PARTIAL')} partial, ${score('MISSED')} missed, ${score('ERROR')} errors (not graded) of ${results.length}; reviews in ${out}`)
}

// Fix commits of the last months, each with the commit that wrote the lines it changed: cases to curate by hand.
function find() {
  const repo = resolve(option('--find'))
  const maxFiles = Number(option('--max-files', '60'))
  const fixes = git(repo, ['log', `--since=${option('--since', '3 months ago')}`, '--no-merges', '--format=%h %s', '-i', '--grep=^fix'])
    .trim().split('\n').filter(Boolean)
  for (const line of fixes) {
    const fix = line.split(' ')[0]
    const counts = {}
    let file = null
    for (const row of git(repo, ['diff', '-U0', `${fix}^`, fix]).split('\n')) {
      if (row.startsWith('--- a/')) file = row.slice(6)
      const hunk = /^@@ -(\d+)(?:,(\d+))? /.exec(row)
      if (!hunk || !file || /\.(test|spec)\.|\.md$|styles?\.ts$/.test(file) || hunk[2] === '0') continue
      const start = Number(hunk[1])
      const blame = spawnSync('git', ['blame', '-s', '-L', `${start},${start + Number(hunk[2] ?? 1) - 1}`, `${fix}^`, '--', file], { cwd: repo, encoding: 'utf8' })
      for (const blamed of blame.stdout.trim().split('\n').filter(Boolean)) {
        const sha = blamed.split(' ')[0].replace('^', '').slice(0, 9)
        counts[sha] = (counts[sha] ?? 0) + 1
      }
    }
    const origin = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
    if (!origin) continue
    const files = git(repo, ['show', '--format=', '--name-only', origin]).trim().split('\n').length
    if (files <= maxFiles) console.log(`${origin} (${files} files) ← fix ${line.slice(0, 120)}`)
  }
}

if (process.argv.includes('--find')) find()
else if (process.argv[2] && !process.argv[2].startsWith('--')) bench()
else console.error('usage: node scripts/mr-bench.mjs <cases.json> [--runs N] | --find <repo>')
