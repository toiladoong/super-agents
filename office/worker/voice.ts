// Read-aloud with VieNeu-TTS (optional, https://github.com/pnnbao97/VieNeu-TTS): its OpenAI-compatible server turns an
// agent's reply into speech on this machine. /super-agents:setup installs it into VOICE_HOME when the person says yes;
// without it the reply card simply has no 🔊 button. The worker starts the server on the first 🔊 and stops it with Orca.
import { spawn, spawnSync } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const VOICE_HOME = join(homedir(), '.super-agents', 'vieneu')
// Always this machine: the replies read aloud hold code and paths, so they never go to an address a repo could set.
export const VOICE_URL = 'http://127.0.0.1:8000'
export const DEFAULT_VOICE = 'Hải Đăng'
// 24 kHz is plenty for speech and halves what each chunk carries to the panel (the server resamples).
export const SAMPLE_RATE = 24000
// The first start downloads the model from Hugging Face: give it time.
const START_TIMEOUT_MS = 5 * 60 * 1000
const CHUNK_CHARS = 250
// On a CPU a chunk takes about half its length to make: a short first one is heard within a few seconds.
const FIRST_CHUNK_CHARS = 100

// `voice.name` in team.json, else the default voice.
export function voiceName(team: unknown): string {
  const name = (team as { voice?: { name?: unknown } } | null)?.voice?.name
  return typeof name === 'string' && name.trim() ? name.trim() : DEFAULT_VOICE
}

// What is worth hearing of a Markdown reply: code blocks, tables and links' targets go, the words stay.
export function speakableText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, '\n')
    .replace(/^\s*\|.*\|\s*$/gm, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|~~)(.+?)\1/g, '$2')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

// Sentences packed into chunks of at most `max` characters, so the first one is heard while the next is made.
export function speechChunks(text: string, max = CHUNK_CHARS, firstMax = FIRST_CHUNK_CHARS): string[] {
  const sentences = text.split(/(?<=[.!?…:;])\s+|\n+/).map((part) => part.trim()).filter(Boolean)
  const pieces = sentences.flatMap((sentence, index) => {
    const limit = index === 0 ? firstMax : max
    return sentence.length <= limit ? [sentence] : splitLong(sentence, limit)
  })
  const chunks: string[] = []
  for (const piece of pieces) {
    const last = chunks.length - 1
    const limit = last === 0 ? firstMax : max
    if (last >= 0 && chunks[last].length + 1 + piece.length <= limit) chunks[last] += ` ${piece}`
    else chunks.push(piece)
  }
  return chunks
}

// A sentence longer than a chunk breaks at its last comma or space before the limit.
function splitLong(sentence: string, max: number): string[] {
  const parts: string[] = []
  let rest = sentence
  while (rest.length > max) {
    const window = rest.slice(0, max)
    const cut = Math.max(window.lastIndexOf(', ') + 1, window.lastIndexOf(' '))
    const at = cut > max / 2 ? cut : max
    parts.push(rest.slice(0, at).trim())
    rest = rest.slice(at).trim()
  }
  return rest ? [...parts, rest] : parts
}

async function isUp(): Promise<boolean> {
  try {
    return (await fetch(`${VOICE_URL}/health`, { signal: AbortSignal.timeout(1500) })).ok
  } catch {
    return false
  }
}

// uv on PATH, else where its installer puts it: a GUI app (Orca on macOS) gets a PATH without ~/.local/bin.
function uvCommand(): string {
  const file = process.platform === 'win32' ? 'uv.exe' : 'uv'
  const candidates = [join(homedir(), '.local', 'bin', file), join(homedir(), '.cargo', 'bin', file)]
  return candidates.find((candidate) => existsSync(candidate)) ?? 'uv'
}

let server: ChildProcess | null = null
let starting: Promise<void> | null = null
// Why the last start failed, for the panel to show instead of waiting on.
let startError: string | null = null
process.once('exit', stopServer)

export async function voiceStatus() {
  return { installed: existsSync(VOICE_HOME), running: await isUp(), startError }
}

// Starts the installed server in the background (the first start loads the model for a minute or more); the panel
// polls voiceStatus until it runs or reports startError. One start at a time.
export function requestStart(log: (message: string) => void): void {
  startError = null
  starting ??= startServer(log)
    .catch((error) => {
      startError = error instanceof Error ? error.message : String(error)
      log(startError)
    })
    .finally(() => {
      starting = null
    })
}

async function startServer(log: (message: string) => void): Promise<void> {
  if (await isUp()) return
  if (!existsSync(VOICE_HOME)) throw new Error(`VieNeu-TTS is not installed in ${VOICE_HOME}`)
  const { ELECTRON_RUN_AS_NODE: _runAsNode, ...env } = process.env
  server = spawn(uvCommand(), ['run', 'python', '-m', 'apps.openai_speech'], {
    cwd: VOICE_HOME,
    env: { ...env, HOST: '127.0.0.1', PORT: '8000', PYTHONIOENCODING: 'utf-8' },
    stdio: 'ignore',
    windowsHide: true,
    // Its own process group, so stopServer can end uv and the python it runs together.
    detached: process.platform !== 'win32'
  })
  const child = server
  // A missing uv fires 'error' and never 'exit': either one ends the wait.
  let failure: string | null = null
  child.on('exit', (code) => {
    failure ??= `VieNeu-TTS stopped (exit ${code ?? '?'}); try "uv run python -m apps.openai_speech" in ${VOICE_HOME}`
    if (server === child) server = null
  })
  child.on('error', (error) => {
    failure = `VieNeu-TTS did not start (${error.message}); is uv installed?`
    if (server === child) server = null
  })
  log(`starting VieNeu-TTS in ${VOICE_HOME}`)
  const deadline = Date.now() + START_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (failure) throw new Error(failure)
    if (await isUp()) return
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  stopServer()
  throw new Error('VieNeu-TTS took too long to start')
}

// Ends uv and its python child too: killing uv alone leaves the server running.
export function stopServer(): void {
  const pid = server?.pid
  server = null
  if (!pid) return
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true })
    else process.kill(-pid, 'SIGTERM')
  } catch {}
}

// One chunk of speech as 16-bit mono PCM at SAMPLE_RATE, base64 (the panel builds an AudioBuffer from it).
export async function speak(voice: string, text: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${VOICE_URL}/v1/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'vieneu-v3-turbo', voice, input: text, response_format: 'pcm', sample_rate: SAMPLE_RATE }),
    signal
  })
  if (!response.ok) throw new Error(`VieNeu-TTS: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`)
  return Buffer.from(await response.arrayBuffer()).toString('base64')
}
