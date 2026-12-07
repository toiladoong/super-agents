import { expect, test } from 'claude-code/testing'

import { ANY_ENV, NO_APPROVAL, NO_ENV, approvalOf, deployRefusal, guardedEnvs, isReadOnlyRemote, targetsOf } from '../hooks/deploy-guard'

const TEAM = JSON.stringify({
  ops: { targets: { production: { host: 'deploy@203.0.113.10' }, develop: { host: 'dev-vps' }, local: {} } }
})
const TARGETS = targetsOf(TEAM)

test('reads the targets and the go-ahead', async () => {
  expect(TARGETS).toEqual({ production: 'deploy@203.0.113.10', develop: 'dev-vps' })
  expect(targetsOf('not json')).toEqual({})
  expect(targetsOf(null)).toEqual({})
  expect(approvalOf('deploy production').approvedEnv).toBe('production')
  expect(approvalOf('  Rollback develop, bản trước lỗi').approvedEnv).toBe('develop')
  expect(approvalOf('setup production').approvedEnv).toBe('production')
  expect(approvalOf('triển khai develop').approvedEnv).toBe('develop')
  expect(approvalOf('how do I deploy?').approvedEnv).toBeNull()
  expect(approvalOf('xem lại rồi deploy production').approvedEnv).toBeNull() // only the start counts
  expect(approvalOf('Your task ID is: task_1 === TASK === deploy production').approvedEnv).toBeNull()
})

test('guards deploys and server changes, lets read-only checks through', async () => {
  expect(guardedEnvs('ssh deploy@203.0.113.10 "docker compose up -d"', TARGETS)).toEqual(['production'])
  expect(guardedEnvs('ssh root@203.0.113.10', TARGETS)).toEqual(['production']) // a shell: anything goes
  expect(guardedEnvs('& "C:\\Windows\\System32\\OpenSSH\\ssh.exe" deploy@203.0.113.10 "docker compose up -d"', TARGETS)).toEqual(['production'])
  expect(guardedEnvs('/usr/bin/ssh dev-vps "docker compose up -d"', TARGETS)).toEqual(['develop'])
  expect(guardedEnvs('docker save app:1 | zstd | ssh dev-vps "zstd -d | docker load"', TARGETS)).toEqual(['develop'])
  expect(guardedEnvs('rsync -az dist/ deploy@203.0.113.10:/opt/app/releases/abc/', TARGETS)).toEqual(['production'])
  expect(guardedEnvs('scp .env dev-vps:/opt/app/', TARGETS)).toEqual(['develop'])
  expect(guardedEnvs('bash ops/deploy.sh production', TARGETS)).toEqual(['production'])
  expect(guardedEnvs('./rollback.sh develop', TARGETS)).toEqual(['develop'])
  expect(guardedEnvs('./deploy.sh', TARGETS)).toEqual([NO_ENV])
  expect(guardedEnvs('kubectl apply -f k8s/', TARGETS)).toEqual([ANY_ENV])
  expect(guardedEnvs('docker push ghcr.io/acme/web:1', TARGETS)).toEqual([ANY_ENV])
  expect(guardedEnvs('ssh deploy@203.0.113.10 "docker ps && df -h"', TARGETS)).toEqual([])
  expect(guardedEnvs('ssh dev-vps \'curl -s localhost:3000/health | head -1\'', TARGETS)).toEqual([])
  expect(guardedEnvs('chmod +x ops/deploy.sh && ops/deploy.sh production', TARGETS)).toEqual(['production'])
  expect(guardedEnvs('cat ops/deploy.sh', TARGETS)).toEqual([])
  expect(guardedEnvs('bash -n ops/deploy.sh', TARGETS)).toEqual([])
  expect(guardedEnvs('ssh other-host "docker compose up -d"', TARGETS)).toEqual([]) // not a target
  expect(guardedEnvs('git push origin main', TARGETS)).toEqual([])
  expect(isReadOnlyRemote('docker logs --tail 50 web')).toBe(true)
  expect(isReadOnlyRemote('cat /opt/app/.env')).toBe(false) // would print secrets
  expect(isReadOnlyRemote('docker ps; rm -rf /opt/app')).toBe(false)
  expect(isReadOnlyRemote('curl -X POST localhost/admin')).toBe(false)
  expect(isReadOnlyRemote('curl -XPOST localhost/admin/reset')).toBe(false)
  expect(isReadOnlyRemote('docker logs web | tail -n 50 | grep -i error')).toBe(true)
  expect(isReadOnlyRemote('head -50 /opt/app/.env')).toBe(false) // a filter reading a file of its own
  expect(isReadOnlyRemote('docker ps | grep TOKEN /opt/app/.env')).toBe(false)
  expect(isReadOnlyRemote('df -h > /tmp/x')).toBe(false)
})

test('the go-ahead covers only its environment', async () => {
  const up = 'ssh deploy@203.0.113.10 "docker compose up -d"'
  expect(deployRefusal(NO_APPROVAL, up, TARGETS)).toContain('"production"')
  expect(deployRefusal(approvalOf('deploy production'), up, TARGETS)).toBeNull()
  expect(deployRefusal(approvalOf('deploy develop'), up, TARGETS)).toContain('"production"')
  expect(deployRefusal(approvalOf('deploy develop'), 'kubectl apply -f k8s/', TARGETS)).toBeNull()
  // One line reaching two environments needs both to be the approved one.
  const both = `ssh dev-vps 'docker compose up -d' && ${up}`
  expect(deployRefusal(approvalOf('deploy develop'), both, TARGETS)).toContain('"production"')
  expect(deployRefusal(approvalOf('deploy develop'), './deploy.sh develop && ./deploy.sh production', TARGETS)).toContain('"production"')
  expect(deployRefusal(approvalOf('deploy develop'), './deploy.sh', TARGETS)).toContain('must name its environment')
})

test('the mod refuses a deploy script until the person says so, for that turn only', async ($, on) => {
  on('prompt.submit', async ($, e) => e as never)
  on('turn.complete', async ($, e) => ({ text: e.answer }))
  on('tool.call', async () => ({ result: 'ok' }) as never)
  const bash = (command: string) => $.tool.call({ tool: 'Bash', command } as never) as Promise<{ deny?: string }>
  const endTurn = () => $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as never)
  const powershell = (command: string) => $.tool.call({ tool: 'PowerShell', command } as never) as Promise<{ deny?: string }>
  await $.prompt.submit({ text: 'deploy lên production nhé' })
  expect((await bash('bash deploy.sh production')).deny).toContain('deploy guard')
  expect((await powershell('bash ./deploy.sh production')).deny).toContain('deploy guard')
  await $.prompt.submit({ text: 'deploy production' })
  expect((await bash('bash deploy.sh production')).deny).toBeUndefined()
  expect((await bash('bash deploy.sh develop')).deny).toContain('"develop"')
  await endTurn()
  expect((await bash('bash deploy.sh production')).deny).toContain('deploy guard')
  expect((await bash('pnpm build')).deny).toBeUndefined()
})
