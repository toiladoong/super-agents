export type OfficeState = 'working' | 'blocked' | 'waiting' | 'done'

export type OfficeAgent = {
  key: string
  title: string
  agent: string
  role: string
  state: OfficeState
  since: number
  tool: string | null
  workspace: string
}

export type OfficeView = { agents: OfficeAgent[]; error: string | null; now: number; lang: 'vi' | 'en' }

declare module 'claude-code' {
  interface PluginState {
    'super-agents': { view: OfficeView; showHelp: boolean; reviewGuard: { isActive: boolean; isTurnAllowed: boolean }; reviewSuggestion: string | null; evidenceGuard: { role: 'coder' | null; hasEdited: boolean; checks: string[]; edits: string[]; before: { hasEdited: boolean; checks: string[] } | null }; deployGuard: { approvedEnv: string | null } }
  }
}
