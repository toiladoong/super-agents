// Rules of the "evidence before done" guard (the hooks that apply them are in register.tsx). In a Claude worker that a
// super-agents orchestrator started as a coder, reporting success (`orca orchestration send --type worker_done
// --outcome succeeded`) is refused while files were edited (by an edit tool or a shell command that writes a file) and
// no build / lint / test command has run since the last edit, or when the report does not show the evidence: a check
// that ran with its result, and the `git diff --stat`. With no check, the report says why ("không có test:" /
// "no test:") and still gives the diff stat. `--outcome failed` always goes through. Anything that is not such a worker
// is left alone.

export type EvidenceGuard = {
  role: 'coder' | null // set once, from the worker's task prompt
  hasEdited: boolean
  checks: string[] // the checks run since the last edit, as `checkOf` gives them
  // The files edited since the last check ('' when not known), and what held before them: editing only the report file
  // itself is no code edit (`withoutReportEdits`).
  edits: string[]
  before: { hasEdited: boolean; checks: string[] } | null
}

export const NO_WORKER: EvidenceGuard = { role: null, hasEdited: false, checks: [], edits: [], before: null }

// A super-agents worker's task names its role file: …/roles/coder.md, or a repo's own (…/roles/web/web-coder.md).
export function workerRole(prompt: string): 'coder' | null {
  if (!/Your task ID is|task_[a-z0-9]+/i.test(prompt)) return null
  return /roles[\\/](?:[\w-]+[\\/])*[\w-]*coder[\w-]*\.md/i.test(prompt) ? 'coder' : null
}

// A command that checks the code: a test runner, a build, a type check or a linter, through any package manager.
const CHECK_WORDS =
  /\b(test|tests|vitest|jest|mocha|pytest|lint|eslint|biome|tsc|typecheck|type-check|build|compile|check|assemble\w*|xcodebuild|swift\s+(?:build|test)|cargo\s+(?:test|build|check|clippy)|go\s+(?:test|build|vet)|dotnet\s+(?:test|build)|mvn|gradlew?)\b/i
// Reading, searching or moving around is not a check, even of files called "test" (Unix and PowerShell commands).
const READ_COMMAND =
  /^(cat|ls|grep|rg|find|head|tail|less|sed|echo|git|cd|pushd|popd|dir|type|Get-Content|gc|Get-ChildItem|gci|Select-String|sls|Set-Location|sl|Test-Path|Write-(?:Host|Output))\b/i
// `orca` (or orca.exe by a quoted path): only `orca plugin test | validate` checks code, the rest coordinates.
const ORCA_COMMAND = /^["']?(?:[^\s"']*[\\/])?orca(?:\.exe)?["']?\s/i
const ORCA_CHECK = /^\S*\s+plugin\s+(test|validate)\b/i
// A shell command that writes a file: in-place edits, PowerShell's file cmdlets, `tee`, or a `>` / `>>` redirect to a
// file (not `2>&1`, `/dev/null`, `$null`, `nul`, nor the `=>` / `->` of code in a quoted argument).
const WRITE_COMMAND =
  /^(sed\s+(-\w*i|--in-place)|perl\s+-\w*i|tee\b|(Set|Add)-Content\b|Out-File\b|New-Item\b|Copy-Item\b|Move-Item\b|Remove-Item\b|cp\b|mv\b|rm\b)/i
const WRITE_REDIRECT = /(^|[^\d&>=-])>>?\s*(?!&|\/dev\/null\b|\$null\b|nul\b)("[^"]+"|'[^']+'|[^\s&|;]+)/i
// .NET's file writes (PowerShell 5.1 writes UTF-8 without BOM this way), formatters and linters that fix files, and git
// putting files back (`git restore --staged` only touches the index).
const DOTNET_WRITE = /\[(?:System\.)?IO\.File\]::(?:Write|Append)\w*\(\s*(?:"([^"]+)"|'([^']+)')?/i
const FORMAT_WRITE = /\b(?:prettier|eslint|biome|lint)\b[^|;&]*\s--(?:write|fix|apply)\b/i
const GIT_WRITE = /^git\s+(?:checkout\b.*\s--(?:\s|$)|restore\b(?![^;&|]*\s(?:--staged|-S)\b))/i
const FILE_ARGUMENT =
  /^(?:tee(?:\s+-a)?|(?:Set|Add)-Content|Out-File)(?:\s+-(?:Path|FilePath|LiteralPath))?\s+(?:"([^"]+)"|'([^']+)'|([^\s;|&]+))/i
// Where a check may send its output without editing the code.
const LOG_FILE = /\.(?:log|txt)$/i

// `writes`: the file a part writes ('' when not known), or null when it writes none.
type Segment = { text: string; isCheck: boolean; writes: string | null }

// A heredoc's lines are data, not commands: `cat > a.md <<'EOF'` keeps its first line, the body goes. Fed to a shell
// (`bash <<'EOF'`, `pwsh -NoProfile <<EOF`) they are commands. PowerShell's here-strings (`@' … '@`) are data too.
const SHELL_FED = /(?:^|[;&|(]\s*)(?:bash|sh|zsh|dash|pwsh|powershell)(?:\.exe)?(?:\s+-\S+)*\s*$/i
function withoutHeredocs(command: string): string {
  return command
    .replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, "''")
    .replace(/<<-?\s*(["']?)(\w+)\1([^\n]*)\n([\s\S]*?)\n\s*\2(?=\s|$)/g, (_, _quote, _tag, rest: string, body: string, at: number, all: string) =>
      SHELL_FED.test(all.slice(all.lastIndexOf('\n', at - 1) + 1, at)) ? `${rest}\n${body}` : `<<${rest}`,
    )
}

const unquoted = (path: string) => path.replace(/^(["'])(.*)\1$/, '$2')
function targetOf(raw: string): string {
  const redirect = WRITE_REDIRECT.exec(raw)
  if (redirect) return unquoted(redirect[2])
  const found = DOTNET_WRITE.exec(raw) ?? FILE_ARGUMENT.exec(raw)
  return found ? (found[1] ?? found[2] ?? found[3] ?? '') : ''
}

// One part of a command line, with redirects dropped and spaces collapsed. A command that writes a file is a write even
// with a check word in it (`rm -rf build`, `cp a tests/a.test.ts`, `eslint --fix`); a check whose output goes to a file
// is a check that writes that file (`afterCommand` lets a log through).
function segmentOf(raw: string): Segment {
  const text = raw.replace(/\s*\d*>>?\s*(&\d|\S+)/g, '').replace(/\s+/g, ' ').trim()
  const isOrca = ORCA_COMMAND.test(raw)
  const isGit = /^git\b/.test(raw)
  const writesFile =
    !isOrca &&
    (isGit
      ? GIT_WRITE.test(raw)
      : WRITE_COMMAND.test(raw) || DOTNET_WRITE.test(raw) || (FORMAT_WRITE.test(raw) && !READ_COMMAND.test(raw)))
  const isCheck = !writesFile && isCheckSegment(text)
  const writes = writesFile || (!isOrca && !isGit && WRITE_REDIRECT.test(raw)) ? targetOf(raw) : null
  return { text, isCheck, writes }
}

// The pipelines of a command line, in order (split at `&&`, `||`, `;`, new lines), each split at `|` into its parts.
// shortcut: separators inside quotes split too; fine for the commands a coder runs, a parser if that bites.
function pipelinesOf(command: string): Segment[][] {
  return withoutHeredocs(command)
    .split(/&&|\|\||;|\r?\n/)
    .map((pipeline) => pipeline.split('|').map((raw) => raw.trim()).filter(Boolean).map(segmentOf))
    .filter((pipeline) => pipeline.length > 0)
}

function isCheckSegment(text: string): boolean {
  if (ORCA_COMMAND.test(text)) return ORCA_CHECK.test(text)
  return !READ_COMMAND.test(text) && CHECK_WORDS.test(text)
}

// The check a command runs (its part that is a check, e.g. `pnpm test` of `cd web && pnpm test 2>&1 | tail`), or null.
export function checkOf(command: string): string | null {
  return pipelinesOf(command).flat().find((segment) => segment.isCheck)?.text ?? null
}

export function isCheckCommand(command: string): boolean {
  return checkOf(command) !== null
}

export function isSuccessReport(command: string): boolean {
  return (
    // `orca`, or orca.exe by a quoted path ("C:\…\orca.exe" orchestration send …).
    /\borca(?:\.exe)?["']?\s+orchestration\s+send\b/.test(command) &&
    /--type[\s=]+["']?worker_done/.test(command) &&
    !/--outcome[\s=]+["']?failed/.test(command)
  )
}

const NO_CHECK_REASON = /(không có test|no test)\s*:/i
// The summary line of `git diff --stat`.
const DIFF_STAT = /\d+\s+files?\s+changed/i
// A check's result: pass / fail counts, an exit code, an error.
const RESULT = /\b(pass(?:ed|es)?|fail(?:ed|s|ures?)?|exit(?:\s+code)?\s*[:=]?\s*\d+|errors?)\b|ĐẠT|lỗi/i

export const EVIDENCE_DENY_REASON =
  'super-agents (evidence before done): files were edited and no build / lint / test has run since the last edit. ' +
  'Run the checks now and put the commands with their results in the report; if this part has no check, say why in ' +
  'the report ("no test: <why>"), or report --outcome failed.'

export const REPORT_DENY_REASON =
  'super-agents (evidence before done): the report must show the evidence in its text: a check command that ran since ' +
  'the last edit, word for word (e.g. "pnpm test"), with its result (pass / fail counts or exit code), and the ' +
  '`git diff --stat` summary ("N files changed, …"). With no check, "no test: <why>" and the diff stat.'

// The file a report is sent from: `--body-file <path>`, or a body read by `$(cat <path>)` / `(Get-Content <path>)`.
// Not a file: `--body-file -` (stdin) and `$(cat <<'EOF' …)` (a heredoc): the report is then the command's own text.
const BODY_FILE = /--body-file(?:\s+|=)(?:"([^"]+)"|'([^']+)'|(\S+))/
const BODY_READ =
  /(?:\$\(|\()\s*(?:cat|Get-Content|gc|type)(?:\s+-(?:Raw|Path|LiteralPath|Encoding\s+\S+))*\s+(?:"([^"]+)"|'([^']+)'|([^\s)'"]+))/i
const ABSOLUTE = /^([a-z]:[\\/]|[\\/]|~)/i
// Git Bash's /c/… is C:/…
const fromGitBash = (path: string) => path.replace(/^\/([a-z])(?=\/|$)/i, (_, drive: string) => `${drive.toUpperCase()}:`)

// The report file, as the shell sees it: a relative path follows the `cd` before the report in the same command line.
// shortcut: a `cd` of an earlier command (the shell keeps it) is not seen, nor Git Bash's /tmp and ~; the refusal says
// to use an absolute Windows path then.
export function reportFileOf(command: string): string | null {
  const match = BODY_FILE.exec(command) ?? BODY_READ.exec(command)
  const path = match ? (match[1] ?? match[2] ?? match[3] ?? null) : null
  if (!path || path === '-' || path.startsWith('<')) return null
  const file = fromGitBash(path)
  if (ABSOLUTE.test(file)) return file
  const before = command.slice(0, Math.max(0, command.search(/\borca(?:\.exe)?["']?\s+orchestration\s+send\b/)))
  let dir = ''
  for (const cd of before.matchAll(/(?:^|&&|;|\n)\s*(?:cd|Set-Location|sl|pushd)\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/gi)) {
    const target = fromGitBash(cd[1] ?? cd[2] ?? cd[3] ?? '')
    dir = ABSOLUTE.test(target) || !dir ? target : `${dir}/${target}`
  }
  return dir ? `${dir}/${file}` : file
}

export function unreadableReportReason(path: string): string {
  return (
    `super-agents (evidence before done): cannot read the report file "${path}", so its evidence cannot be checked. ` +
    'Give a path that exists (absolute, or from the session folder; on Windows a Windows path such as C:/…, since ' +
    "Git Bash's /tmp and ~ are not readable from here), or write the report in the command itself."
  )
}

// A report the hook cannot read: piped on stdin (`cat r.md | orca … --body-file -`) or `$(cat < r.md)`.
const STDIN_REPORT = /--body-file(?:\s+|=)-(?=\s|$)|\$\(\s*(?:cat|Get-Content|gc|type)\s+</i
export const STDIN_HINT =
  ' The hook cannot read a report piped on stdin: write it to a file and send it with --body-file <path>.'

// Paths compared as the same file: forward slashes, Git Bash's /c/ as C:, no case (Windows), relative to the worktree.
const normal = (path: string) => fromGitBash(path.replace(/\\/g, '/')).replace(/\/+$/, '').toLowerCase()
const inWorktree = (path: string, root: string | null) => {
  const file = normal(path).replace(/^\.\//, '')
  return ABSOLUTE.test(file) || root === null ? file : `${root}/${file}`
}

// The state as it was before the edits since the last check, when each of them wrote the report file itself: writing
// the report after the checks is no code edit. Only that file: `root` ($.session.root()) is where the session started,
// maybe a folder inside the worktree, so a file outside it can still be code. `root` only places a relative path.
// shortcut: a relative path is taken from the session folder, not the shell's cd; `..` is not resolved.
export function withoutReportEdits(state: EvidenceGuard, reportPath: string | null, root?: string): EvidenceGuard {
  const edits = state.edits ?? []
  if (edits.length === 0 || !state.before) return state
  const top = root ? normal(root) : null
  const report = reportPath ? inWorktree(reportPath, top) : null
  const isNoCodeEdit = (path: string) => {
    if (!path) return false
    const file = inWorktree(path, top)
    return file === report
  }
  if (!edits.every(isNoCodeEdit)) return state
  return { ...state, hasEdited: state.before.hasEdited, checks: [...state.before.checks, ...(state.checks ?? [])], edits: [], before: null }
}

// `refusal` for a command whose report may be in a file: that file is read (with `readFile`, the hook's `$.fs.read`)
// and held to the same rules; a file that cannot be read refuses the report. `root` is the worktree.
export async function refusalReading(
  state: EvidenceGuard,
  command: string,
  readFile: (path: string) => Promise<string>,
  root?: string,
): Promise<string | null> {
  if (state.role !== 'coder' || !isSuccessReport(command)) return null
  const path = reportFileOf(command)
  const guard = withoutReportEdits(state, path, root)
  if (!path) {
    const reason = refusal(guard, command)
    return reason === REPORT_DENY_REASON && STDIN_REPORT.test(command) && !/<<-?\s*["']?\w/.test(command)
      ? reason + STDIN_HINT
      : reason
  }
  const text = await readFile(path).catch(() => null)
  return text === null ? unreadableReportReason(path) : refusal(guard, command, text)
}

// Why the command is refused, or null when it may run. `reportText` is the content of the file the report is sent
// from (`reportFileOf`), read by the hook; the same rules hold for it as for a report written in the command.
export function refusal(state: EvidenceGuard, command: string, reportText?: string): string | null {
  if (state.role !== 'coder' || !isSuccessReport(command) || !state.hasEdited) return null
  const text = reportText === undefined ? command : `${command}\n${reportText}`
  const hasNoCheckReason = NO_CHECK_REASON.test(text)
  const checks = state.checks ?? [] // a state of an older version has none
  if (checks.length === 0 && !hasNoCheckReason) return EVIDENCE_DENY_REASON
  if (!DIFF_STAT.test(text)) return REPORT_DENY_REASON
  if (hasNoCheckReason) return null
  const report = text.replace(/\s+/g, ' ')
  return checks.some((check) => report.includes(check)) && RESULT.test(text) ? null : REPORT_DENY_REASON
}

export function afterPrompt(state: EvidenceGuard, prompt: string): EvidenceGuard {
  if (state.role) return state
  const role = workerRole(prompt)
  return role ? { ...state, role } : state
}

// An edit of `path` ('' when not known). A state of an older version may lack `checks`, `edits` and `before`.
export function afterEdit(state: EvidenceGuard, path = ''): EvidenceGuard {
  if (!state.role) return state
  const edits = state.edits ?? []
  const before = edits.length > 0 && state.before ? state.before : { hasEdited: state.hasEdited, checks: state.checks ?? [] }
  return { ...state, hasEdited: true, checks: [], edits: edits.includes(path) ? edits : [...edits, path], before }
}

const afterCheck = (state: EvidenceGuard, check: string): EvidenceGuard => ({
  ...state,
  checks: [...(state.checks ?? []), check],
  edits: [],
  before: null,
})

// A shell command that ran (not refused): a part that writes a file is an edit, a check part counts as evidence (a
// failing check too, its result goes in the report), in the order they come. A check may log its output to a *.log /
// *.txt file (`pnpm test > out.log`, `| tee run.log`, `| Out-File r.txt`); written anywhere else, the output is an edit
// after the check (`node build.js > src/gen.ts`, `pnpm build | Set-Content src/a.ts`).
export function afterCommand(state: EvidenceGuard, command: string): EvidenceGuard {
  if (!state.role) return state
  return pipelinesOf(command).reduce<EvidenceGuard>((guard, pipeline) => {
    const isLedByCheck = pipeline[0].isCheck
    return pipeline.reduce<EvidenceGuard>((inner, segment) => {
      const checked = segment.isCheck ? afterCheck(inner, segment.text) : inner
      if (segment.writes === null) return checked
      const isLog = (segment.isCheck || isLedByCheck) && LOG_FILE.test(segment.writes)
      return isLog ? checked : afterEdit(checked, segment.writes)
    }, guard)
  }, state)
}
