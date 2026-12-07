// Rules of the deploy guard (the hooks that apply them are in register.tsx). Deploying, rolling back and changing a
// server are the hardest steps to undo, so a shell command that does one is refused until the person's own prompt of
// this turn says so: "deploy <env>", "rollback <env>" or "setup <env>" (also "triển khai <env>"). The go-ahead lasts that
// turn (its subagents included) and only for that environment; the next turn asks again.
// Guarded: ssh / scp / rsync / sftp to a host of `ops.targets` in .agents/team.json, `deploy.sh` / `rollback.sh`, and
// kubectl / helm changes and docker push. An ssh to a target that only reads (docker ps, logs, df, curl …) is let through
// at any time, so `ops check` needs no go-ahead. An Orca worker never gets one: the person types in another tab.

export type DeployGuard = { approvedEnv: string | null }

export const NO_APPROVAL: DeployGuard = { approvedEnv: null }

// env → host ("deploy@203.0.113.10", or an ssh config alias), from `ops.targets.<env>.host`.
export type Targets = Record<string, string>

export function targetsOf(teamJson: string | null | undefined): Targets {
  try {
    const targets = JSON.parse(teamJson ?? '{}')?.ops?.targets ?? {}
    return Object.fromEntries(
      Object.entries(targets as Record<string, { host?: unknown }>).flatMap(([env, target]) =>
        typeof target?.host === 'string' && target.host.trim() ? [[env, target.host.trim()]] : []
      )
    )
  } catch {
    return {}
  }
}

// Only the start of the prompt counts: "deploy production" goes ahead, "deploy production thế nào?" does too, but
// "how do I deploy?" does not name an environment first.
const APPROVAL = /^\s*(?:deploy|rollback|setup|triển\s+khai)\s+([A-Za-z][\w-]*)(?![\p{L}\p{N}])/iu

// A prompt from an orchestrator (an Orca task or message) is not the person: it never goes ahead.
const FROM_ORCHESTRATOR = /Your task ID is|\btask_[a-z0-9]+|orca orchestration/i

export function approvalOf(prompt: string): DeployGuard {
  if (FROM_ORCHESTRATOR.test(prompt)) return NO_APPROVAL
  return { approvedEnv: APPROVAL.exec(prompt)?.[1]?.toLowerCase() ?? null }
}

const CLUSTER_CHANGE =
  /\b(?:kubectl\s+(?:apply|delete|create|replace|patch|rollout|scale|set|edit|drain)|helm\s+(?:install|upgrade|uninstall|rollback|delete)|docker\s+push)\b/
const SCRIPT = /(?:^|[\s/\\"'])(?:deploy|rollback)\.sh(?:["']?\s+([A-Za-z][\w-]*))?/
// Reading, checking or editing the scripts is not running them.
const ABOUT_SCRIPT = /^\s*(?:cat|less|head|tail|grep|rg|git|ls|wc|diff|chmod|shellcheck|code|bash\s+-n|sh\s+-n)\b/
// The parts of a command line: `a && b`, `a; b`, `a || b`, `a | b`.
const SEPARATORS = /(&&|\|\||;|\|)/
// Also by a full path: `"C:\Windows\System32\OpenSSH\ssh.exe" host …`, `/usr/bin/ssh host …`.
const REMOTE = /(?:^|[\s;&|("'\\/])(ssh|scp|rsync|sftp)(?:\.exe)?["']?\s/

// Remote commands that only read, without leaking secrets (no `cat`, `docker inspect`, `compose config`: they print env).
const READ_ONLY =
  /^(?:docker\s+(?:ps|logs|images|info|version|stats\s+--no-stream|system\s+df|compose\s+(?:ps|logs|images|ls))|systemctl\s+(?:status|is-active|is-enabled|list-units)|journalctl|df|du|free|uptime|uname|lsb_release|nproc|whoami|hostname|ss|netstat|ufw\s+status|ls|ps|curl|dig|getent|cat\s+\/etc\/os-release)(?:\s|$)/
// Filters only read what is piped in (`docker logs web | tail`): a file of their own (`head .env`) could be a secret.
const FILTER = /^(?:grep|head|tail|wc|sort|uniq)(?:\s|$)/
const NAMES_A_FILE = /\s(?![-\d])\S*(?:\/|\.env)/
const CURL_WRITES = /\s-(?:X|d|T|F|o|O)|--data|--upload|--output|--request/

export function isReadOnlyRemote(remote: string): boolean {
  if (!remote.trim() || /[>`]|\$\(/.test(remote)) return false
  const parts = remote.split(SEPARATORS)
  return parts.every((part, index) => {
    if (index % 2 === 1) return true // a separator
    const step = part.trim().replace(/^sudo\s+/, '')
    if (parts[index - 1] === '|' && FILTER.test(step)) return !NAMES_A_FILE.test(step)
    return READ_ONLY.test(step) && !(step.startsWith('curl') && CURL_WRITES.test(` ${step}`))
  })
}

const unquote = (text: string) => text.trim().replace(/^(['"])([\s\S]*)\1$/, '$2')

// The command reaches `host`: the remote command of an ssh ('' for a shell), null for a copy (scp / rsync / sftp);
// undefined when the host is not in it.
function remoteOf(command: string, host: string): string | null | undefined {
  const name = host.replace(/^.*@/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // "203.0.113.10", "root@203.0.113.10", "deploy@203.0.113.10:/opt/app" (any user: setup logs in as root first).
  const reaches = new RegExp(`^(?:[^@\\s]+@)?${name}(?::|$)`)
  const tokens = command.split(/\s+/)
  const at = tokens.findIndex((token) => reaches.test(token.replace(/^["']|["']$/g, '')))
  if (at < 0) return undefined
  if (REMOTE.exec(command)?.[1] !== 'ssh') return null
  return unquote(tokens.slice(at + 1).join(' '))
}

// A deploy / rollback script run without naming its environment: no go-ahead covers it.
export const NO_ENV = '?'
// A cluster / registry change (kubectl, helm, docker push): any environment's go-ahead covers it.
export const ANY_ENV = '*'

// Every environment the command changes (a command line can reach several); empty = nothing guarded.
export function guardedEnvs(command: string, targets: Targets): string[] {
  const envs = new Set<string>()
  if (CLUSTER_CHANGE.test(command)) envs.add(ANY_ENV)
  // Each part on its own: `chmod +x deploy.sh && ./deploy.sh production` still runs it.
  for (const part of command.split(SEPARATORS)) {
    const script = ABOUT_SCRIPT.test(part) ? null : SCRIPT.exec(part)
    if (script) envs.add(script[1]?.toLowerCase() ?? NO_ENV)
  }
  if (REMOTE.test(command)) {
    for (const [env, host] of Object.entries(targets)) {
      const remote = remoteOf(command, host)
      if (remote !== undefined && !(remote !== null && isReadOnlyRemote(remote))) envs.add(env.toLowerCase())
    }
  }
  return [...envs]
}

export function deployDenyReason(env: string | null): string {
  if (env === NO_ENV) {
    return 'super-agents (deploy guard): a deploy / rollback script must name its environment (`deploy.sh <env>`); run it again with it.'
  }
  const target = env ?? '<env>'
  return (
    `super-agents (deploy guard): this command deploys / rolls back / changes ${env ? `"${env}"` : 'a server'} and the ` +
    `person has not said so this turn. Stop, show what it will do (commit, image, target) and ask them to answer ` +
    `"deploy ${target}" (or "rollback ${target}" / "setup ${target}"). Read-only checks over ssh are allowed; never ` +
    'work around this guard.'
  )
}

// Why the command is refused, or null when it may run.
export function deployRefusal(state: DeployGuard, command: string, targets: Targets): string | null {
  // Every environment it reaches must be the approved one: "deploy develop" never opens production on the same line.
  const refused = guardedEnvs(command, targets).find(
    (env) => env === NO_ENV || !state.approvedEnv || (env !== ANY_ENV && env !== state.approvedEnv)
  )
  return refused === undefined ? null : deployDenyReason(refused === ANY_ENV ? null : refused)
}
