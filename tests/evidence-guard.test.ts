import { expect, test } from 'claude-code/testing'

import { EVIDENCE_DENY_REASON, NO_WORKER, REPORT_DENY_REASON, afterCommand, afterEdit, afterPrompt, isCheckCommand, isSuccessReport, refusal, refusalReading, reportFileOf, unreadableReportReason, workerRole } from '../hooks/evidence-guard'

const TASK = 'You are working inside Orca, a multi-agent IDE. Your task ID is: task_7ee9 === TASK === Read E:/x/skills/dev/roles/coder.md and follow it.'
const DIFF_STAT = 'git diff --stat: a.ts | 2 +-, 1 file changed, 1 insertion(+), 1 deletion(-)'
// A report with no evidence, and one with the check run, its result and the diff stat.
const BARE = 'orca orchestration send --type worker_done --outcome succeeded --subject "done" --body "Changed a.ts"'
const DONE = `orca orchestration send --type worker_done --outcome succeeded --subject "done" --body "Changed a.ts. pnpm test: 12 pass, 0 fail. ${DIFF_STAT}"`

test('reads the worker, the checks and the report', async () => {
  expect(workerRole(TASK)).toBe('coder')
  expect(workerRole('Your task ID is: task_1 === TASK === Read .agents/roles/web/web-coder.md')).toBe('coder')
  expect(workerRole('Your task ID is: task_1 === TASK === Read E:/x/roles/reviewer.md')).toBeNull()
  expect(workerRole('fix the header, see roles/coder.md')).toBeNull()
  expect(isCheckCommand('pnpm --filter webApp test')).toBe(true)
  expect(isCheckCommand('npx tsc --noEmit -p webApp')).toBe(true)
  expect(isCheckCommand('./gradlew :core:testDebugUnitTest')).toBe(true)
  expect(isCheckCommand('cd office && orca plugin test .')).toBe(true)
  expect(isCheckCommand('cat src/test/a.ts')).toBe(false)
  expect(isCheckCommand('git log --oneline')).toBe(false)
  expect(isSuccessReport(BARE)).toBe(true)
  expect(isSuccessReport('"C:\\orca\\resources\\bin\\orca.exe" orchestration send --type worker_done --body "x"')).toBe(true)
  expect(isSuccessReport('orca orchestration send --type worker_done --outcome failed --body "x"')).toBe(false)
  expect(isSuccessReport('orca orchestration send --type question --body "x"')).toBe(false)
})

test('orca coordination commands are not checks', async () => {
  expect(isCheckCommand('orca orchestration check --from orca_session_id:1')).toBe(false)
  expect(isCheckCommand('"C:\\orca\\resources\\bin\\orca.exe" orchestration check')).toBe(false)
  expect(isCheckCommand('cd webApp && orca orchestration check')).toBe(false)
  const edited = afterEdit(afterPrompt(NO_WORKER, TASK))
  expect(refusal(afterCommand(edited, 'orca orchestration check --wait'), DONE)).toBe(EVIDENCE_DENY_REASON)
})

test('a coder that edited reports success only after a check, or with a reason, or as failed', async () => {
  const coder = afterPrompt(NO_WORKER, TASK)
  expect(refusal(coder, BARE)).toBeNull() // nothing edited: nothing to check
  const edited = afterEdit(coder)
  expect(refusal(edited, DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(edited, `${BARE} --body "không có test: chỉ đổi chữ. ${DIFF_STAT}"`)).toBeNull()
  expect(refusal(edited, BARE.replace('succeeded', 'failed'))).toBeNull()
  const checked = afterCommand(edited, 'pnpm test')
  expect(refusal(checked, DONE)).toBeNull()
  expect(refusal(afterEdit(checked), DONE)).toBe(EVIDENCE_DENY_REASON) // a later edit makes the check stale
  expect(refusal(afterEdit(NO_WORKER), BARE)).toBeNull() // not a worker: left alone
  expect(afterPrompt(coder, 'Your task ID is: task_2 Read roles/reviewer.md')).toBe(coder) // the role is set once
})

test('the success report carries the check that ran, its result and the diff stat', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test 2>&1 | tail -20')
  expect(refusal(checked, BARE)).toBe(REPORT_DENY_REASON) // no command, no result, no diff stat
  expect(refusal(checked, DONE.replace(DIFF_STAT, ''))).toBe(REPORT_DENY_REASON) // no diff stat
  expect(refusal(checked, DONE.replace('pnpm test: 12 pass, 0 fail.', 'pnpm test ran.'))).toBe(REPORT_DENY_REASON) // no result
  expect(refusal(checked, DONE.replace('pnpm test', 'pnpm lint'))).toBe(REPORT_DENY_REASON) // a check that did not run
  expect(refusal(checked, DONE)).toBeNull()
  expect(refusal(checked, DONE.replace('12 pass, 0 fail', 'exit code 0'))).toBeNull()
  // "no test:" still needs the diff stat.
  const edited = afterEdit(afterPrompt(NO_WORKER, TASK))
  expect(refusal(edited, `${BARE} --body "no test: copy only"`)).toBe(REPORT_DENY_REASON)
})

test('a file written by a shell command counts as an edit', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  expect(refusal(afterCommand(checked, "sed -i 's/a/b/' src/a.ts"), DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(checked, 'echo x > src/a.ts'), DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(checked, "Set-Content -Path src/a.ts -Value 'x'"), DONE)).toBe(EVIDENCE_DENY_REASON)
  // A shell edit by a coder that had not edited yet also needs a check.
  expect(refusal(afterCommand(afterPrompt(NO_WORKER, TASK), 'echo x >> src/a.ts'), DONE)).toBe(EVIDENCE_DENY_REASON)
  // Not writes: output thrown away, a check logging to a file, an edit followed by its check.
  expect(refusal(afterCommand(checked, 'ls src 2>/dev/null'), DONE)).toBeNull()
  expect(refusal(afterCommand(checked, 'pnpm test > out.log 2>&1'), DONE)).toBeNull()
  expect(refusal(afterCommand(checked, "sed -i 's/a/b/' src/a.ts && pnpm test"), DONE)).toBeNull()
})

test('in a coder worker the mod refuses the success report until a check ran, in Bash and PowerShell', async ($, on) => {
  // The engine beneath the plugin: prompts pass, every tool call runs fine.
  on('prompt.submit', async ($, e) => e as never)
  on('tool.call', async () => ({ result: 'ok' }) as never)
  const bash = (command: string) => $.tool.call({ tool: 'Bash', command } as never) as Promise<{ deny?: string }>
  const powershell = (command: string) => $.tool.call({ tool: 'PowerShell', command } as never) as Promise<{ deny?: string }>
  await $.prompt.submit({ text: TASK } as never)
  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' } as never)
  expect((await bash(DONE)).deny).toBe(EVIDENCE_DENY_REASON)
  expect((await powershell(DONE)).deny).toBe(EVIDENCE_DENY_REASON)
  await powershell('pnpm test')
  expect((await powershell(BARE)).deny).toBe(REPORT_DENY_REASON)
  expect((await powershell(DONE)).deny).toBeUndefined()
  await powershell("Set-Content -Path a.ts -Value 'c'")
  expect((await bash(DONE)).deny).toBe(EVIDENCE_DENY_REASON)
})

test('a report sent from a file names that file', async () => {
  expect(reportFileOf(`${BARE} --body-file report.md`)).toBe('report.md')
  expect(reportFileOf(String.raw`orca orchestration send --type worker_done --body-file="C:\tmp\my report.md"`)).toBe(String.raw`C:\tmp\my report.md`)
  expect(reportFileOf('orca orchestration send --type worker_done --body "$(cat /tmp/report.md)"')).toBe('/tmp/report.md')
  expect(reportFileOf(String.raw`orca orchestration send --type worker_done --body (Get-Content -Raw 'C:\tmp\r.md')`)).toBe(String.raw`C:\tmp\r.md`)
  expect(reportFileOf(String.raw`orca orchestration send --type worker_done --body "$(Get-Content C:\tmp\r.md -Raw)"`)).toBe(String.raw`C:\tmp\r.md`)
  expect(reportFileOf(DONE)).toBeNull()
})

test('a report sent from a file is read and held to the same rules', async () => {
  const files: Record<string, string> = {
    'good.md': `Changed a.ts.\npnpm test: 12 pass, 0 fail.\n${DIFF_STAT}\n`,
    'bare.md': 'Changed a.ts.\n',
  }
  const readFile = async (path: string) => {
    const text = files[path]
    if (text === undefined) throw new Error('ENOENT')
    return text
  }
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  const send = 'orca orchestration send --type worker_done --outcome succeeded --subject "done"'
  expect(await refusalReading(checked, `${send} --body-file bare.md`, readFile)).toBe(REPORT_DENY_REASON)
  expect(await refusalReading(checked, `${send} --body "$(cat 'bare.md')"`, readFile)).toBe(REPORT_DENY_REASON)
  expect(await refusalReading(checked, `${send} --body-file "good.md"`, readFile)).toBeNull()
  expect(await refusalReading(checked, `${send} --body "$(cat good.md)"`, readFile)).toBeNull()
  expect(await refusalReading(checked, `${send} --body (Get-Content -Raw good.md)`, readFile)).toBeNull()
  expect(await refusalReading(checked, `${send} --body-file missing.md`, readFile)).toBe(unreadableReportReason('missing.md'))
  expect(await refusalReading(checked, DONE, readFile)).toBeNull() // written in the command: no file read
})

test('the mod refuses a report whose file it cannot read', async ($, on) => {
  // Under the test kit nothing implements $.fs.read, so every report file is unreadable here.
  on('prompt.submit', async ($, e) => e as never)
  on('tool.call', async () => ({ result: 'ok' }) as never)
  const powershell = (command: string) => $.tool.call({ tool: 'PowerShell', command } as never) as Promise<{ deny?: string }>
  await $.prompt.submit({ text: TASK } as never)
  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' } as never)
  await powershell('pnpm test')
  const send = 'orca orchestration send --type worker_done --outcome succeeded --subject "done"'
  expect((await powershell(`${send} --body-file C:/tmp/report.md`)).deny).toBe(unreadableReportReason('C:/tmp/report.md'))
  expect((await powershell(DONE)).deny).toBeUndefined()
})

const SEND = 'orca orchestration send --type worker_done --outcome succeeded --subject "done"'
const noFile = async (): Promise<string> => {
  throw new Error('no file')
}

test('a report written in the command by a heredoc or on stdin is read from the command', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  const heredoc = `${SEND} --body "$(cat <<'EOF'\npnpm test: 12 passed\n${DIFF_STAT}\nEOF\n)"`
  expect(reportFileOf(heredoc)).toBeNull()
  expect(await refusalReading(checked, heredoc, noFile)).toBeNull()
  const stdin = `${SEND} --body-file - <<'EOF'\npnpm test: 12 passed\n${DIFF_STAT}\nEOF`
  expect(reportFileOf(stdin)).toBeNull()
  expect(await refusalReading(checked, stdin, noFile)).toBeNull()
  // Piped from a file the hook does not open: only the command's own text counts.
  expect(await refusalReading(checked, `cat r.md | ${SEND} --body-file -`, noFile)).toContain(REPORT_DENY_REASON)
})

test('a shell write counts before a check word in it, and reading is not a check', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  for (const write of ['Set-Content src/a.test.ts "x"', 'cp x.ts tests/a.test.ts', 'rm -rf build']) {
    expect(refusal(afterCommand(checked, write), DONE)).toBe(EVIDENCE_DENY_REASON)
  }
  for (const read of ['Get-Content tests/a.test.ts', 'Select-String -Path src/a.ts -Pattern test', 'dir tests', 'cd build', 'Set-Location build', 'Get-ChildItem tests', 'type tests\a.test.ts']) {
    expect(isCheckCommand(read)).toBe(false)
  }
})

test('logging a check to a file keeps the check, and => is no redirect', async () => {
  const edited = afterEdit(afterPrompt(NO_WORKER, TASK))
  expect(refusal(afterCommand(edited, 'pnpm test | Out-File r.txt'), DONE)).toBeNull()
  expect(refusal(afterCommand(edited, 'pnpm test 2>&1 | tee run.log'), DONE)).toBeNull()
  const checked = afterCommand(edited, 'pnpm test')
  expect(refusal(afterCommand(checked, 'grep -n "=>" src/a.ts'), DONE)).toBeNull()
  expect(refusal(afterCommand(checked, 'node -e "[1].map(x => x)"'), DONE)).toBeNull()
})

test('a report file path follows the shell: cd before it and Git Bash drive paths', async () => {
  expect(reportFileOf(`cd web && ${SEND} --body-file report.md`)).toBe('web/report.md')
  expect(reportFileOf(`${SEND} --body-file /c/tmp/r.md`)).toBe('C:/tmp/r.md')
  expect(reportFileOf(`cd /c/work && ${SEND} --body-file r.md`)).toBe('C:/work/r.md')
  expect(reportFileOf(`cd web && ${SEND} --body-file C:/abs/r.md`)).toBe('C:/abs/r.md')
  // /tmp and ~ of Git Bash cannot be mapped from here: the refusal says what to use instead.
  expect(unreadableReportReason('/tmp/r.md')).toContain('Git Bash')
})

test('a guard state from an older version (no checks) does not throw', async () => {
  const legacy = { role: 'coder', hasEdited: true, isCheckedSinceEdit: true } as never
  expect(refusal(legacy, DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(legacy, 'pnpm test'), DONE)).toBeNull()
})

// Round 2 of the branch review.
const GOOD_REPORT = `Changed a.ts.\npnpm test: 12 pass, 0 fail.\n${DIFF_STAT}\n`
const reads = (path: string) => async (asked: string) => {
  if (asked !== path) throw new Error('ENOENT')
  return GOOD_REPORT
}

test('writing the report file itself is no code edit', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK), 'E:/w/src/a.ts'), 'pnpm test')
  // Written by the Write tool, then sent by --body-file (relative to the worktree, or absolute).
  const written = afterEdit(checked, 'E:/w/report.md')
  expect(await refusalReading(written, `${SEND} --body-file report.md`, reads('report.md'), 'E:/w')).toBeNull()
  const windows = String.raw`E:\w\report.md`
  expect(await refusalReading(written, `${SEND} --body-file ${windows}`, reads(windows), String.raw`E:\w`)).toBeNull()
  // Written by cat > file <<EOF, outside the session folder.
  const catted = afterCommand(checked, `cat > C:/tmp/report.md <<'EOF'\n${GOOD_REPORT}EOF`)
  expect(await refusalReading(catted, `${SEND} --body-file C:/tmp/report.md`, reads('C:/tmp/report.md'), 'E:/w')).toBeNull()
  // A code edit before the report is still an edit with no check since.
  const codeThenReport = afterEdit(afterEdit(checked, 'E:/w/src/a.ts'), 'E:/w/report.md')
  expect(await refusalReading(codeThenReport, `${SEND} --body-file report.md`, reads('report.md'), 'E:/w')).toBe(EVIDENCE_DENY_REASON)
  // Another file of the worktree is an edit.
  expect(await refusalReading(afterEdit(checked, 'E:/w/other.md'), `${SEND} --body-file report.md`, reads('report.md'), 'E:/w')).toBe(EVIDENCE_DENY_REASON)
})

test('the mod keeps guarding when the worktree cannot be known', async ($, on) => {
  // Under the test kit nothing implements $.session.root (as for $.fs.read): an edit anywhere is then an edit, and the
  // failure lets no report through.
  on('prompt.submit', async ($, e) => e as never)
  on('tool.call', async () => ({ result: 'ok' }) as never)
  const bash = (command: string) => $.tool.call({ tool: 'Bash', command } as never) as Promise<{ deny?: string }>
  await $.prompt.submit({ text: TASK } as never)
  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' } as never)
  await bash('pnpm test')
  expect((await bash(DONE)).deny).toBeUndefined()
  await $.tool.call({ tool: 'Write', file_path: '//elsewhere/share/notes.md', content: 'x' } as never)
  expect((await bash(DONE)).deny).toBe(EVIDENCE_DENY_REASON)
})

test('a PowerShell here-string is data, not commands', async () => {
  const edited = afterEdit(afterPrompt(NO_WORKER, TASK))
  expect(refusal(afterCommand(edited, `$b = @'\npnpm test: 12 passed\n'@`), DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(edited, `$b = @"\npnpm test: 12 passed\n"@; Write-Output $b`), DONE)).toBe(EVIDENCE_DENY_REASON)
})

test('a heredoc fed to a shell is run as commands', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  expect(refusal(afterCommand(checked, `bash <<'EOF'\nsed -i 's/a/b/' src/a.ts\nEOF`), DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(checked, `pwsh -NoProfile <<EOF\nSet-Content src/a.ts x\nEOF`), DONE)).toBe(EVIDENCE_DENY_REASON)
  const edited = afterEdit(afterPrompt(NO_WORKER, TASK))
  expect(refusal(afterCommand(edited, `sh <<'EOF'\npnpm test\nEOF`), DONE)).toBeNull()
})

test('a check writing its output into the code is an edit; to a log it is not', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  expect(refusal(afterCommand(checked, 'node build.js > src/gen.ts'), DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(checked, 'pnpm build | Set-Content src/a.ts'), DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(checked, 'pnpm build | tee src/a.ts'), DONE)).toBe(EVIDENCE_DENY_REASON)
  expect(refusal(afterCommand(checked, 'pnpm test > out.txt'), DONE)).toBeNull()
  expect(refusal(afterCommand(checked, 'pnpm test | Out-File -FilePath run.log'), DONE)).toBeNull()
})

test('more commands that write files', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  for (const write of [
    "[IO.File]::WriteAllText('src/a.ts', $text)",
    "[System.IO.File]::AppendAllText('src/a.ts', 'x')",
    'git checkout -- src/a.ts',
    'git restore src/a.ts',
    'npx prettier --write src',
    'pnpm eslint --fix src',
    'pnpm lint --fix',
  ]) {
    expect(refusal(afterCommand(checked, write), DONE)).toBe(EVIDENCE_DENY_REASON)
  }
  // Reading git is still no write.
  expect(refusal(afterCommand(checked, 'git diff --stat'), DONE)).toBeNull()
  expect(refusal(afterCommand(checked, 'git restore --staged src/a.ts'), DONE)).toBeNull()
})

test('a report read from stdin that is refused says to send it by --body-file', async () => {
  const checked = afterCommand(afterEdit(afterPrompt(NO_WORKER, TASK)), 'pnpm test')
  for (const command of [`cat r.md | ${SEND} --body-file -`, `${SEND} --body "$(cat < r.md)"`]) {
    const reason = await refusalReading(checked, command, noFile)
    expect(reason).toContain(REPORT_DENY_REASON)
    expect(reason).toContain('--body-file <path>')
  }
  // Written in the command: no hint.
  expect(await refusalReading(checked, BARE, noFile)).toBe(REPORT_DENY_REASON)
})

// Round 3: $.session.root() is where the session started, which may be a folder inside the worktree.
test('a session started in a subfolder still counts an edit above it', async () => {
  const coder = afterPrompt(NO_WORKER, TASK)
  const edited = afterEdit(coder, 'E:/Work/Git/super-agents/hooks/evidence-guard.ts')
  const send = `${SEND} --body "done"`
  expect(await refusalReading(edited, send, noFile, 'E:/Work/Git/super-agents/skills/dev')).toBe(EVIDENCE_DENY_REASON)
  const checked = afterCommand(coder, 'pnpm test')
  expect(await refusalReading(afterEdit(checked, 'C:/notes/n.md'), DONE, noFile, 'E:/w')).toBe(EVIDENCE_DENY_REASON)
})
