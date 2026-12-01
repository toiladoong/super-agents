// Plays text through the plugin worker's VieNeu-TTS (office/worker/voice.ts), chunk by chunk: the next chunk is made
// while the current one plays, one request at a time (a CPU server takes one). Audio is built from 16-bit PCM with Web
// Audio, so no media URL has to pass the frame's CSP.
// Exposes window.voicePlayer = { play(chunks, { voice, onState }), stop() }. onState: 'starting' | 'speaking' |
// 'playing' | 'idle'. play rejects with { code: 'not_installed' } when VieNeu-TTS is not on this machine.
;(function () {
  const START_POLL_MS = 2000
  const START_TIMEOUT_MS = 5 * 60 * 1000

  let context = null
  let source = null
  // Bumped by stop(): a play that sees another number quits.
  let run = 0

  function toBuffer(pcmBase64, sampleRate) {
    const bytes = Uint8Array.from(atob(pcmBase64), (char) => char.charCodeAt(0))
    const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1)
    const buffer = context.createBuffer(1, Math.max(1, samples.length), sampleRate)
    const channel = buffer.getChannelData(0)
    for (let index = 0; index < samples.length; index += 1) channel[index] = samples[index] / 32768
    return buffer
  }

  function playBuffer(buffer) {
    return new Promise((resolve) => {
      source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      source.onended = resolve
      source.start()
      // A suspended context never ends the source: the clip's own length ends the wait.
      setTimeout(resolve, buffer.duration * 1000 + 500)
    })
  }

  // Starts the installed server when it is not running and waits for it.
  async function ensureRunning(myRun, onState) {
    let status = await orca.plugin.request('voice.status')
    if (status.running) return
    if (!status.installed) throw Object.assign(new Error('VieNeu-TTS is not installed'), { code: 'not_installed' })
    onState('starting')
    // Its answer has the last start's error cleared, so an old failure does not stop this try.
    status = await orca.plugin.request('voice.start')
    const deadline = Date.now() + START_TIMEOUT_MS
    while (!status.running) {
      if (myRun !== run) return
      // The worker says why a start failed (uv missing, the server exited): no point waiting longer.
      if (status.startError) throw new Error(status.startError)
      if (Date.now() > deadline) throw new Error('VieNeu-TTS did not start')
      await new Promise((resolve) => setTimeout(resolve, START_POLL_MS))
      status = await orca.plugin.request('voice.status')
    }
  }

  // Call it from the click itself: the AudioContext is made before the first await, while the gesture still counts.
  async function play(chunks, { voice, onState = () => {} } = {}) {
    stop()
    const myRun = run
    context ??= new AudioContext()
    let next = null
    // Not awaited: without a gesture it stays pending, and the rest must still run (and end).
    void context.resume()
    try {
      await ensureRunning(myRun, onState)
      // Stopped while the server started: send nothing, the one-at-a-time server would make the next read wait.
      if (myRun !== run) return
      // Orca checks the input is JSON: an `undefined` field is refused ("input: Invalid input"), so voice goes only when set.
      const fetchChunk = (text) => orca.plugin.request('voice.speak', voice ? { text, voice } : { text })
      next = chunks.length ? fetchChunk(chunks[0]) : null
      for (let index = 0; index < chunks.length && myRun === run; index += 1) {
        onState('speaking')
        const { pcm, sampleRate } = await next
        if (myRun !== run) return
        next = index + 1 < chunks.length ? fetchChunk(chunks[index + 1]) : null
        onState('playing')
        await playBuffer(toBuffer(pcm, sampleRate))
      }
    } finally {
      next?.catch(() => {})
      if (myRun === run) onState('idle')
    }
  }

  function stop() {
    run += 1
    try {
      source?.stop()
    } catch {}
    source = null
  }

  window.voicePlayer = { play, stop }
})()
