import { expect, test } from 'claude-code/testing'

import { EVIDENCE_DENY_REASON, NO_WORKER, afterCommand, afterEdit, afterPrompt, isCheckCommand, isSuccessReport, refusal, workerRole } from '../hooks/evidence-guard'

const TASK = 'You are working inside Orca, a multi-agent IDE. Your task ID is: task_7ee9 === TASK === Read E:/x/skills/dev/roles/coder.md and follow it.'
const DONE = 'orca orchestration send --type worker_done --outcome succeeded --subject "done" --body "Changed a.ts"'

test('reads the worker, the checks and the report', async () => {
  expect(workerRole(TASK)).toBe('coder')
  expect(workerRole('Your task ID is: task_1 === TASK === Read .agents/roles/web/web-coder.md')).toBe('coder')
  expect(workerRole('Your task ID is: task_1 === TASK === Read E:/x/roles/reviewer.md')).toBeNull()
  expect(workerRole('fix the header, see roles/coder.md')).toBeNull()
  expect(isCheckCommand('pnpm --filter webApp test')).toBe(true)
  expect(isCheckCommand('npx tsc --noEmit -p webApp')).toBe(true)
  expect(isCheckCommand('./gradlew :core:testDebugUnitTest')).toBe(true)
  expect(isCheckCommand('cat src/test/a.ts')).toBe(false)
  expect(isCheckCommand('git log --oneline')).toBe(false)
  expect(isSuccessReport(DONE)).toBe(true)
  expect(isSuccessReport('"C:\\orca\\resources\\bin\\orca.exe" orchestration send --type worker_done --body "x"')).toBe(true)
  expect(isSuccessReport('orca orchestration send --type worker_done --outcome failed --body "x"')).toBe(false)
  expect(isSuccessReport('orca orchestration send --type question --body "x"')).toBe(false)
})

test('a coder that edited reports success only after a check, or with a reason, or as failed', async () => {
  const coder = afterPrompt(NO_WORKER, TASK)
  expect(refusal(coder, DONE)).toBeNull() // nothing edited: nothing to check
  const edited = afterEdit(coder)
  expect(refusal(edited, DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(edited, `${DONE} --body "không có test: chỉ đổi chữ"`)).toBeNull()
  expect(refusal(edited, DONE.replace('succeeded', 'failed'))).toBeNull()
  const checked = afterCommand(edited, 'pnpm test')
  expect(refusal(checked, DONE)).toBeNull()
  expect(refusal(afterEdit(checked), DONE)).toBe(EVIDENCE_DENY_REASON) // a later edit makes the check stale
  expect(refusal(afterEdit(NO_WORKER), DONE)).toBeNull() // not a worker: left alone
  expect(afterPrompt(coder, 'Your task ID is: task_2 Read roles/reviewer.md')).toBe(coder) // the role is set once
})

test('in a coder worker the mod refuses the success report until a check ran', async ($, on) => {
  // The engine beneath the plugin: prompts pass, every tool call runs fine.
  on('prompt.submit', async ($, e) => e as never)
  on('tool.call', async () => ({ result: 'ok' }) as never)
  const bash = (command: string) => $.tool.call({ tool: 'Bash', command } as never) as Promise<{ deny?: string }>
  await $.prompt.submit({ text: TASK } as never)
  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' } as never)
  expect((await bash(DONE)).deny).toBe(EVIDENCE_DENY_REASON)
  await bash('pnpm test')
  expect((await bash(DONE)).deny).toBeUndefined()
})
