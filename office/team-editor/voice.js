// The "Voice" section of the Team editor: `voice.name` in team.json, the VieNeu-TTS voice of the panel's 🔊 Read
// (optional). The list is VieNeu's editors' picks, so it shows without starting the server; a name typed in the file
// stays as its own option. "Listen" plays a sample through window.voicePlayer.
// Exposes window.voiceSection(editor) → { render(team) }; `editor` gives the shared helpers.
;(function () {
  // VieNeu-TTS v3 Turbo's editors' picks (GET /v1/voices, `featured`), checked 2026-12-01; the default first.
  const VOICES = [
    ['Hải Đăng', 'Nam · Bắc'],
    ['Adam bựa', 'Nam · Bắc'],
    ['Trúc Ly', 'Nữ · Bắc'],
    ['Thiện Minh', 'Nam · Bắc'],
    ['Mai Anh', 'Nữ · Bắc'],
    ['Thùy Dung', 'Nữ · Nam'],
    ['Thiền Tâm Đức', 'Nam · Bắc'],
    ['Ngọc Huyền', 'Nữ · Bắc'],
    ['Quang Sơn', 'Nam · Trung'],
    ['Ngọc Trân', 'Nữ · Trung']
  ]

  window.voiceSection = function voiceSection({ box, session, currentTeam, commit, t }) {
    const note = document.createElement('span')
    note.className = 'hint'
    let isPlaying = false

    function handleVoiceChange(select) {
      const team = currentTeam()
      const voice = { ...(team.voice || {}) }
      // The default voice needs no key: the file stays as it was unless the person picks another one.
      if (select.value === VOICES[0][0]) delete voice.name
      else voice.name = select.value
      if (Object.keys(voice).length) team.voice = voice
      else delete team.voice
      commit(team)
    }

    function handleListen(select, button) {
      if (isPlaying) {
        window.voicePlayer.stop()
        isPlaying = false
        button.textContent = t().voiceListen
        return
      }
      isPlaying = true
      button.textContent = t().reply.stop
      const handleState = (state) => {
        if (state === 'idle') {
          isPlaying = false
          button.textContent = t().voiceListen
        }
        note.textContent = state === 'starting' ? t().reply.starting : state === 'speaking' ? t().reply.speaking : ''
      }
      window.voicePlayer.play([t().voiceSample], { voice: select.value, onState: handleState }).catch((error) => {
        isPlaying = false
        button.textContent = t().voiceListen
        note.textContent = error.code === 'not_installed' ? t().reply.notInstalled : `${t().reply.voiceFailed}${error.message}`
      })
    }

    function render(team) {
      const name = team.voice?.name || VOICES[0][0]
      const known = VOICES.some(([voice]) => voice === name)
      const select = document.createElement('select')
      const options = known ? VOICES : [...VOICES, [name, '']]
      select.replaceChildren(...options.map(([voice, kind]) => new Option(kind ? `${voice} (${kind})` : voice, voice)))
      select.value = name
      select.disabled = session.readOnly
      select.addEventListener('change', () => handleVoiceChange(select))
      const listen = document.createElement('button')
      listen.textContent = isPlaying ? t().reply.stop : t().voiceListen
      listen.addEventListener('click', () => handleListen(select, listen))
      box.replaceChildren(select, ' ', listen, ' ', note)
    }

    return { render }
  }
})()
