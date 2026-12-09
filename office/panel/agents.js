// Agent state from Orca, read by the plugin's worker through `orca worktree ps` (every workspace, with each session's
// name, AI and tool): refreshed every few seconds while the panel shows, and at once when an agent changes state.
// Exposes window.agentStore = { list(), load(), onChange(fn) }.
;(function () {
  // A finished agent stays at its desk this long, then leaves the office.
  const DONE_LINGER_MS = 10 * 60 * 1000
  const POLL_MS = 3000
  // Workers are titled "<role> · <part>" by the dev skill; a leading role word wins, else the first one in the title
  // ("ABC-1 coder fix …", as orchestrators sometimes name tasks their own way).
  const LEADING_ROLE = /^(orchestrator|researcher|designer|planner|coder|reviewer|skeptic|tester|devops)\b/i
  const ANY_ROLE = /\b(orchestrator|researcher|designer|planner|coder|reviewer|skeptic|tester|devops)\b/i

  let agents = []
  let isRefreshing = false
  const listeners = []

  function roleOf(title) {
    const match = LEADING_ROLE.exec(title || '') || ANY_ROLE.exec(title || '')
    return match ? match[1].toLowerCase() : 'agent'
  }

  function notify() {
    listeners.forEach((listener) => listener())
  }

  function list() {
    const now = Date.now()
    return agents.filter((agent) => agent.state !== 'done' || now - agent.stateStartedAt < DONE_LINGER_MS)
  }

  // One request at a time: a slow Orca must not pile up `orca` processes in the worker.
  async function refresh() {
    if (isRefreshing || document.hidden) return
    isRefreshing = true
    try {
      const snapshot = await orca.plugin.request('agents.snapshot')
      // The orchestrator's tab gets no title of ours (Orca names it after the chat): it is the one workers report to.
      const parents = new Set(snapshot.agents.map((agent) => agent.parentKey).filter(Boolean))
      agents = snapshot.agents
        .map((agent) => {
          // The task title first; a worker reused for a task titled without its role still has it in its chat name.
          const titleRole = roleOf(agent.title)
          const role = titleRole === 'agent' ? roleOf(agent.chatName) : titleRole
          return { ...agent, role: role === 'agent' && parents.has(agent.key) ? 'orchestrator' : role }
        })
        // Orchestrators take the first desks, the rest keep a stable order.
        .sort((a, b) => (b.role === 'orchestrator') - (a.role === 'orchestrator') || a.key.localeCompare(b.key))
      notify()
    } finally {
      isRefreshing = false
    }
  }

  async function load() {
    await refresh()
    setInterval(() => void refresh().catch(() => {}), POLL_MS)
    orca.on('agent.status.changed', () => void refresh().catch(() => {}))
  }

  window.agentStore = {
    list,
    load,
    roleOf,
    onChange: (listener) => listeners.push(listener)
  }
})()
