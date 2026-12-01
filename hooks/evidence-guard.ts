// Rules of the "evidence before done" guard (the hooks that apply them are in register.tsx). In a Claude worker that a
// super-agents orchestrator started as a coder, reporting success (`orca orchestration send --type worker_done
// --outcome succeeded`) is refused while files were edited and no build / lint / test command has run since the last
// edit. The report goes through once a check ran, with `--outcome failed`, or when it says why there is no check
// ("không có test:" / "no test:"). Anything that is not such a worker is left alone.

export type EvidenceGuard = {
  role: 'coder' | null // set once, from the worker's task prompt
  hasEdited: boolean
  isCheckedSinceEdit: boolean
}

export const NO_WORKER: EvidenceGuard = { role: null, hasEdited: false, isCheckedSinceEdit: false }

// A super-agents worker's task names its role file: …/roles/coder.md, or a repo's own (…/roles/web/web-coder.md).
export function workerRole(prompt: string): 'coder' | null {
  if (!/Your task ID is|task_[a-z0-9]+/i.test(prompt)) return null
  return /roles[\\/](?:[\w-]+[\\/])*[\w-]*coder[\w-]*\.md/i.test(prompt) ? 'coder' : null
}

// A command that checks the code: a test runner, a build, a type check or a linter, through any package manager.
const CHECK_WORDS =
  /\b(test|tests|vitest|jest|mocha|pytest|lint|eslint|biome|tsc|typecheck|type-check|build|compile|check|assemble\w*|xcodebuild|swift\s+(?:build|test)|cargo\s+(?:test|build|check|clippy)|go\s+(?:test|build|vet)|dotnet\s+(?:test|build)|mvn|gradlew?)\b/i

export function isCheckCommand(command: string): boolean {
  // Reading or searching files that happen to be called "test" is not a check.
  if (/^\s*(cat|ls|grep|rg|find|head|tail|less|sed|echo|git)\b/.test(command)) return false
  return CHECK_WORDS.test(command)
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

export const EVIDENCE_DENY_REASON =
  'super-agents (evidence before done): files were edited and no build / lint / test has run since the last edit. ' +
  'Run the checks now and put the commands with their results in the report; if this part has no check, say why in ' +
  'the report ("no test: <why>"), or report --outcome failed.'

// Why the command is refused, or null when it may run.
export function refusal(state: EvidenceGuard, command: string): string | null {
  if (state.role !== 'coder' || !isSuccessReport(command)) return null
  if (!state.hasEdited || state.isCheckedSinceEdit || NO_CHECK_REASON.test(command)) return null
  return EVIDENCE_DENY_REASON
}

export function afterPrompt(state: EvidenceGuard, prompt: string): EvidenceGuard {
  if (state.role) return state
  const role = workerRole(prompt)
  return role ? { ...state, role } : state
}

export function afterEdit(state: EvidenceGuard): EvidenceGuard {
  return state.role ? { ...state, hasEdited: true, isCheckedSinceEdit: false } : state
}

// Only a check that ran (not refused) counts; a failing check is still evidence, its result goes in the report.
export function afterCommand(state: EvidenceGuard, command: string): EvidenceGuard {
  return state.role && isCheckCommand(command) ? { ...state, isCheckedSinceEdit: true } : state
}
