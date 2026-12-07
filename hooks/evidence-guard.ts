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
}

export const NO_WORKER: EvidenceGuard = { role: null, hasEdited: false, checks: [] }

// A super-agents worker's task names its role file: …/roles/coder.md, or a repo's own (…/roles/web/web-coder.md).
export function workerRole(prompt: string): 'coder' | null {
  if (!/Your task ID is|task_[a-z0-9]+/i.test(prompt)) return null
  return /roles[\\/](?:[\w-]+[\\/])*[\w-]*coder[\w-]*\.md/i.test(prompt) ? 'coder' : null
}

// A command that checks the code: a test runner, a build, a type check or a linter, through any package manager.
const CHECK_WORDS =
  /\b(test|tests|vitest|jest|mocha|pytest|lint|eslint|biome|tsc|typecheck|type-check|build|compile|check|assemble\w*|xcodebuild|swift\s+(?:build|test)|cargo\s+(?:test|build|check|clippy)|go\s+(?:test|build|vet)|dotnet\s+(?:test|build)|mvn|gradlew?)\b/i
// Reading or searching files that happen to be called "test" is not a check.
const READ_COMMAND = /^(cat|ls|grep|rg|find|head|tail|less|sed|echo|git)\b/
// `orca` (or orca.exe by a quoted path): only `orca plugin test | validate` checks code, the rest coordinates.
const ORCA_COMMAND = /^["']?(?:[^\s"']*[\\/])?orca(?:\.exe)?["']?\s/i
const ORCA_CHECK = /^\S*\s+plugin\s+(test|validate)\b/i
// A shell command that writes a file: in-place edits, PowerShell's file cmdlets, `tee`, or a `>` / `>>` redirect to a
// file (not `2>&1`, `/dev/null`, `$null`, `nul`).
const WRITE_COMMAND =
  /^(sed\s+(-\w*i|--in-place)|perl\s+-\w*i|tee\b|(Set|Add)-Content\b|Out-File\b|New-Item\b|Copy-Item\b|Move-Item\b|Remove-Item\b|cp\b|mv\b|rm\b)/i
const WRITE_REDIRECT = /(^|[^\d&>])>>?\s*(?!&|\/dev\/null\b|\$null\b|nul\b)[^\s&|;]/i

// The parts of a command line, in order (split at `&&`, `||`, `;`, `|`, new lines), with redirects dropped and spaces
// collapsed. shortcut: separators inside quotes split too; fine for the commands a coder runs, a parser if that bites.
function segmentsOf(command: string): { text: string; isWrite: boolean }[] {
  return command
    .split(/&&|\|\||;|\||\r?\n/)
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      const isOrcaOrGit = ORCA_COMMAND.test(raw) || /^git\b/.test(raw)
      return {
        text: raw.replace(/\s*\d*>>?\s*(&\d|\S+)/g, '').replace(/\s+/g, ' ').trim(),
        isWrite: !isOrcaOrGit && (WRITE_COMMAND.test(raw) || WRITE_REDIRECT.test(raw)),
      }
    })
}

function isCheckSegment(text: string): boolean {
  if (ORCA_COMMAND.test(text)) return ORCA_CHECK.test(text)
  return !READ_COMMAND.test(text) && CHECK_WORDS.test(text)
}

// The check a command runs (its part that is a check, e.g. `pnpm test` of `cd web && pnpm test 2>&1 | tail`), or null.
export function checkOf(command: string): string | null {
  return segmentsOf(command).find((segment) => isCheckSegment(segment.text))?.text ?? null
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
const BODY_FILE = /--body-file(?:\s+|=)(?:"([^"]+)"|'([^']+)'|(\S+))/
const BODY_READ =
  /(?:\$\(|\()\s*(?:cat|Get-Content|gc|type)(?:\s+-(?:Raw|Path|LiteralPath|Encoding\s+\S+))*\s+(?:"([^"]+)"|'([^']+)'|([^\s)'"]+))/i

export function reportFileOf(command: string): string | null {
  const match = BODY_FILE.exec(command) ?? BODY_READ.exec(command)
  return match ? (match[1] ?? match[2] ?? match[3] ?? null) : null
}

export function unreadableReportReason(path: string): string {
  return (
    `super-agents (evidence before done): cannot read the report file "${path}", so its evidence cannot be checked. ` +
    'Give a path that exists (absolute, or from the session folder), or write the report in the command itself.'
  )
}

// `refusal` for a command whose report may be in a file: that file is read (with `readFile`, the hook's `$.fs.read`)
// and held to the same rules; a file that cannot be read refuses the report.
export async function refusalReading(
  state: EvidenceGuard,
  command: string,
  readFile: (path: string) => Promise<string>,
): Promise<string | null> {
  const path = state.role === 'coder' && isSuccessReport(command) ? reportFileOf(command) : null
  if (!path) return refusal(state, command)
  const text = await readFile(path).catch(() => null)
  return text === null ? unreadableReportReason(path) : refusal(state, command, text)
}

// Why the command is refused, or null when it may run. `reportText` is the content of the file the report is sent
// from (`reportFileOf`), read by the hook; the same rules hold for it as for a report written in the command.
export function refusal(state: EvidenceGuard, command: string, reportText?: string): string | null {
  if (state.role !== 'coder' || !isSuccessReport(command) || !state.hasEdited) return null
  const text = reportText === undefined ? command : `${command}\n${reportText}`
  const hasNoCheckReason = NO_CHECK_REASON.test(text)
  if (state.checks.length === 0 && !hasNoCheckReason) return EVIDENCE_DENY_REASON
  if (!DIFF_STAT.test(text)) return REPORT_DENY_REASON
  if (hasNoCheckReason) return null
  const report = text.replace(/\s+/g, ' ')
  return state.checks.some((check) => report.includes(check)) && RESULT.test(text) ? null : REPORT_DENY_REASON
}

export function afterPrompt(state: EvidenceGuard, prompt: string): EvidenceGuard {
  if (state.role) return state
  const role = workerRole(prompt)
  return role ? { ...state, role } : state
}

export function afterEdit(state: EvidenceGuard): EvidenceGuard {
  return state.role ? { ...state, hasEdited: true, checks: [] } : state
}

// A shell command that ran (not refused): a part that writes a file is an edit, a check part counts as evidence (a
// failing check too, its result goes in the report), in the order they come.
export function afterCommand(state: EvidenceGuard, command: string): EvidenceGuard {
  if (!state.role) return state
  return segmentsOf(command).reduce<EvidenceGuard>((guard, segment) => {
    if (isCheckSegment(segment.text)) return { ...guard, checks: [...guard.checks, segment.text] }
    return segment.isWrite ? afterEdit(guard) : guard
  }, state)
}
