// The reply card: click a desk to see that agent's last reply in full, copy it, or hear it (🔊, VieNeu-TTS through
// window.voicePlayer, only when it is installed on this machine).
// Exposes window.replyCard = { open(agent), handleLanguageChanged() }.
;(function () {
  const i18n = window.officeI18n
  const card = document.getElementById('reply')
  const title = document.getElementById('reply-title')
  const text = document.getElementById('reply-text')
  const note = document.getElementById('reply-note')
  const readButton = document.getElementById('reply-read')
  const copyButton = document.getElementById('reply-copy')
  const closeButton = document.getElementById('reply-close')

  let chunks = []
  let isPlaying = false
  // Bumped on every open: a slow answer for an earlier desk is dropped.
  let openCount = 0

  const words = () => i18n.t.reply

  function setNote(message) {
    note.textContent = message || ''
  }

  function setPlaying(playing) {
    isPlaying = playing
    readButton.textContent = playing ? words().stop : words().read
  }

  async function open(agent) {
    const myOpen = ++openCount
    window.voicePlayer.stop()
    setPlaying(false)
    card.hidden = false
    title.textContent = agent.title || agent.agent || 'agent'
    text.textContent = ''
    chunks = []
    readButton.hidden = true
    setNote(words().loading)
    if (!agent.sessionId) return setNote(words().empty)
    try {
      const reply = await orca.plugin.request('reply.read', { sessionId: agent.sessionId })
      if (myOpen !== openCount) return
      text.textContent = reply.text
      chunks = reply.chunks
      const canSpeak = reply.voice.installed || reply.voice.running
      readButton.hidden = !canSpeak || !chunks.length
      setNote(!reply.text ? words().empty : canSpeak ? '' : words().notInstalled)
    } catch (error) {
      if (myOpen === openCount) setNote(`${words().readFailed}${error.message}`)
    }
  }

  function handleVoiceState(state) {
    if (state === 'idle') setPlaying(false)
    setNote(state === 'starting' ? words().starting : state === 'speaking' ? words().speaking : '')
  }

  function handleRead() {
    if (isPlaying) {
      window.voicePlayer.stop()
      setPlaying(false)
      return setNote('')
    }
    setPlaying(true)
    window.voicePlayer.play(chunks, { onState: handleVoiceState }).catch((error) => {
      setPlaying(false)
      setNote(error.code === 'not_installed' ? words().notInstalled : `${words().voiceFailed}${error.message}`)
    })
  }

  // The frame may not get clipboard access: then the text is selected for Ctrl+C.
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text.textContent)
      setNote(words().copied)
    } catch {
      const range = document.createRange()
      range.selectNodeContents(text)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      setNote(words().selected)
    }
  }

  function handleClose() {
    openCount += 1
    window.voicePlayer.stop()
    setPlaying(false)
    card.hidden = true
  }

  function handleLanguageChanged() {
    readButton.textContent = isPlaying ? words().stop : words().read
    copyButton.textContent = words().copy
    closeButton.title = words().close
  }

  readButton.addEventListener('click', handleRead)
  copyButton.addEventListener('click', handleCopy)
  closeButton.addEventListener('click', handleClose)
  handleLanguageChanged()

  window.replyCard = { open, handleLanguageChanged }
})()
