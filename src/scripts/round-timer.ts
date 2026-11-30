// Muay Thai round timer. Runs entirely in the browser: no network, no storage.
type Phase = 'ready' | 'prep' | 'work' | 'rest' | 'done'

const PREP_MS = 5000
const WARNING_MS = 10000
const TICK_MS = 200
const ORDINALS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const root = $<HTMLDivElement>('timer')

if (root) {
  const digits = $('timer-digits')
  const roundLabel = $('timer-round')
  const phaseLabel = $('timer-phase')
  const bar = $('timer-bar')
  const status = $('timer-status')
  const summary = $('timer-summary')
  const startButton = $<HTMLButtonElement>('timer-start')
  const resetButton = $<HTMLButtonElement>('timer-reset')
  const readButton = $<HTMLButtonElement>('timer-read')
  const settings = $<HTMLFieldSetElement>('timer-settings')
  const roundsInput = $<HTMLInputElement>('timer-rounds')
  const lengthInput = $<HTMLInputElement>('timer-length')
  const restInput = $<HTMLInputElement>('timer-rest')
  const soundInput = $<HTMLInputElement>('timer-sound')
  const voiceInput = $<HTMLInputElement>('timer-voice')
  const wakeInput = $<HTMLInputElement>('timer-wake')
  const presets = Array.from(root.querySelectorAll<HTMLButtonElement>('.timer__preset'))

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  let phase: Phase = 'ready'
  let round = 1
  let running = false
  let endAt = 0
  let remainingMs = 0
  let phaseMs = 0
  let warned = false
  let interval = 0
  let audio: AudioContext | null = null
  let wakeLock: WakeLockSentinel | null = null

  const clamp = (value: number, min: number, max: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

  const config = () => ({
    rounds: Math.round(clamp(parseFloat(roundsInput.value), 1, 20, 5)),
    workMs: Math.round(clamp(parseFloat(lengthInput.value), 0.5, 10, 3) * 2) * 30000,
    restMs: Math.round(clamp(parseFloat(restInput.value), 0, 5, 2) * 2) * 30000,
  })

  const format = (ms: number) => {
    const total = Math.max(0, Math.ceil(ms / 1000))
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
  }

  const spoken = (ms: number) => {
    const total = Math.max(0, Math.ceil(ms / 1000))
    const minutes = Math.floor(total / 60)
    const seconds = total % 60
    const parts = []
    if (minutes) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`)
    if (seconds || !minutes) parts.push(`${seconds} ${seconds === 1 ? 'second' : 'seconds'}`)
    return parts.join(' ')
  }

  const announce = (text: string) => {
    status.textContent = text
  }

  const updateSummary = () => {
    const { rounds, workMs, restMs } = config()
    const total = rounds * workMs + (rounds - 1) * restMs
    summary.textContent = `Total: ${format(total)} after a 5 second get-ready.`
    if (phase === 'ready') {
      digits.textContent = format(workMs)
      phaseLabel.textContent = `Round 1 of ${rounds}`
    }
  }

  const syncPresetState = () => {
    const { rounds, workMs, restMs } = config()
    for (const button of presets) {
      const [r, w, s] = (button.dataset.preset ?? '').split(',').map(Number)
      button.setAttribute('aria-pressed', String(r === rounds && w * 1000 === workMs && s * 1000 === restMs))
    }
  }

  // Audio ----------------------------------------------------------------
  const ensureAudio = () => {
    if (!audio) {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (Context) audio = new Context()
    }
    if (audio?.state === 'suspended') void audio.resume()
  }

  const strike = (at: number, gain: number) => {
    if (!audio) return
    // Inharmonic partials with different decay times give a metallic bell.
    const partials: Array<[number, number, number]> = [[1, 1, 2.6], [2.76, 0.55, 1.6], [5.4, 0.3, 0.9], [8.93, 0.15, 0.5]]
    for (const [ratio, level, decay] of partials) {
      const osc = audio.createOscillator()
      const amp = audio.createGain()
      osc.type = 'sine'
      osc.frequency.value = 660 * ratio
      amp.gain.setValueAtTime(0.0001, at)
      amp.gain.exponentialRampToValueAtTime(gain * level, at + 0.005)
      amp.gain.exponentialRampToValueAtTime(0.0001, at + decay)
      osc.connect(amp).connect(audio.destination)
      osc.start(at)
      osc.stop(at + decay + 0.05)
    }
  }

  const knock = (at: number) => {
    if (!audio) return
    const osc = audio.createOscillator()
    const amp = audio.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(320, at)
    osc.frequency.exponentialRampToValueAtTime(140, at + 0.08)
    amp.gain.setValueAtTime(0.0001, at)
    amp.gain.exponentialRampToValueAtTime(0.7, at + 0.004)
    amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.12)
    osc.connect(amp).connect(audio.destination)
    osc.start(at)
    osc.stop(at + 0.15)
  }

  const sound = (kind: 'start' | 'end' | 'warning') => {
    if (!soundInput.checked || !audio) return
    const now = audio.currentTime + 0.02
    if (kind === 'start') strike(now, 0.5)
    if (kind === 'end') [0, 0.45, 0.9].forEach((offset) => strike(now + offset, 0.5))
    if (kind === 'warning') [0, 0.22].forEach((offset) => knock(now + offset))
  }

  const say = (text: string) => {
    if (!voiceInput.checked || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-GB'
    window.speechSynthesis.speak(utterance)
  }

  // Screen wake lock ------------------------------------------------------
  const acquireWake = async () => {
    if (!('wakeLock' in navigator) || !wakeInput.checked || wakeLock) return
    try {
      wakeLock = await navigator.wakeLock.request('screen')
      wakeLock.addEventListener('release', () => { wakeLock = null })
    } catch {
      wakeLock = null
    }
  }
  const releaseWake = () => {
    void wakeLock?.release().catch(() => {})
    wakeLock = null
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && running) void acquireWake()
  })

  // Rendering -------------------------------------------------------------
  const render = () => {
    const { rounds } = config()
    root.dataset.phase = phase
    digits.textContent = format(phase === 'done' ? 0 : phase === 'ready' ? config().workMs : remainingMs)
    const labels: Record<Phase, string> = {
      ready: 'Ready',
      prep: 'Get ready',
      work: round === rounds ? 'Last round' : `Round ${round}`,
      rest: 'Rest',
      done: 'Finished',
    }
    roundLabel.textContent = labels[phase]
    phaseLabel.textContent = phase === 'done' ? `${rounds} of ${rounds} rounds complete` : `Round ${round} of ${rounds}`
    const progress = phase === 'ready' || phase === 'done' || !phaseMs ? (phase === 'done' ? 1 : 0) : 1 - remainingMs / phaseMs
    bar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`
    startButton.textContent = running ? 'Pause' : phase === 'ready' ? 'Start' : phase === 'done' ? 'Start again' : 'Resume'
    settings.disabled = phase !== 'ready' && phase !== 'done'
    for (const button of presets) button.disabled = settings.disabled
  }

  const enter = (next: Phase, duration: number, overrunMs = 0) => {
    const { rounds } = config()
    phase = next
    phaseMs = duration
    warned = false
    endAt = Date.now() + duration - overrunMs
    remainingMs = duration - overrunMs
    if (!reducedMotion.matches) {
      root.classList.remove('timer--flash')
      void root.offsetWidth
      root.classList.add('timer--flash')
    }
    if (next === 'work') {
      sound('start')
      const last = round === rounds
      const call = last ? 'Last round' : `Round ${ORDINALS[round] ?? round}`
      say(call)
      announce(`${last ? 'Last round' : `Round ${round}`} of ${rounds}. Work. ${spoken(duration)}.`)
    } else if (next === 'rest') {
      sound('end')
      say('Rest')
      announce(`Round ${round} complete. Rest. ${spoken(duration)}.`)
    } else if (next === 'prep') {
      announce('Get ready.')
    }
    render()
  }

  const advance = (overrunMs: number) => {
    const { rounds, workMs, restMs } = config()
    if (phase === 'prep') {
      enter('work', workMs, overrunMs)
    } else if (phase === 'work') {
      if (round >= rounds) {
        finish()
      } else if (restMs > 0) {
        enter('rest', restMs, overrunMs)
      } else {
        sound('end')
        round += 1
        enter('work', workMs, overrunMs)
      }
    } else if (phase === 'rest') {
      round += 1
      enter('work', workMs, overrunMs)
    }
  }

  const finish = () => {
    phase = 'done'
    running = false
    window.clearInterval(interval)
    releaseWake()
    sound('end')
    say('Workout complete')
    announce('Workout complete.')
    render()
  }

  const tick = () => {
    if (!running) return
    remainingMs = endAt - Date.now()
    if (phase === 'work' && !warned && phaseMs > WARNING_MS * 1.5 && remainingMs <= WARNING_MS) {
      warned = true
      sound('warning')
    }
    if (remainingMs <= 0) {
      advance(-remainingMs)
      return
    }
    digits.textContent = format(remainingMs)
    bar.style.transform = `scaleX(${Math.min(1, Math.max(0, 1 - remainingMs / phaseMs))})`
  }

  const start = () => {
    ensureAudio()
    running = true
    if (phase === 'ready' || phase === 'done') {
      round = 1
      document.dispatchEvent(new CustomEvent('dee:track', { detail: { name: 'Dee.Web.TimerStarted' } }))
      enter('prep', PREP_MS)
    } else {
      endAt = Date.now() + remainingMs
      announce('Resumed.')
    }
    window.clearInterval(interval)
    interval = window.setInterval(tick, TICK_MS)
    void acquireWake()
    render()
  }

  const pause = () => {
    running = false
    remainingMs = Math.max(0, endAt - Date.now())
    window.clearInterval(interval)
    window.speechSynthesis?.cancel()
    releaseWake()
    announce(`Paused. ${spoken(remainingMs)} remaining.`)
    render()
  }

  const reset = () => {
    running = false
    window.clearInterval(interval)
    window.speechSynthesis?.cancel()
    releaseWake()
    phase = 'ready'
    round = 1
    phaseMs = 0
    announce('Timer reset.')
    render()
    updateSummary()
  }

  startButton.addEventListener('click', () => (running ? pause() : start()))
  resetButton.addEventListener('click', reset)
  readButton.addEventListener('click', () => {
    const { workMs } = config()
    announce(`${phase === 'ready' ? spoken(workMs) : spoken(running ? endAt - Date.now() : remainingMs)} ${phase === 'ready' ? 'per round' : 'remaining'}.`)
  })

  for (const button of presets) {
    button.addEventListener('click', () => {
      const [r, w, s] = (button.dataset.preset ?? '').split(',').map(Number)
      roundsInput.value = String(r)
      lengthInput.value = String(w / 60)
      restInput.value = String(s / 60)
      if (phase === 'done') reset()
      updateSummary()
      syncPresetState()
    })
  }
  for (const input of [roundsInput, lengthInput, restInput]) {
    input.addEventListener('input', () => {
      if (phase === 'done') reset()
      updateSummary()
      syncPresetState()
    })
  }
  soundInput.addEventListener('change', () => { if (soundInput.checked) ensureAudio() })
  voiceInput.addEventListener('change', () => { if (!voiceInput.checked) window.speechSynthesis?.cancel() })
  wakeInput.addEventListener('change', () => {
    if (!running) return
    if (wakeInput.checked) void acquireWake()
    else releaseWake()
  })

  // Show only the options this browser can honour.
  if ('speechSynthesis' in window) $('timer-voice-label').hidden = false
  if ('wakeLock' in navigator) $('timer-wake-label').hidden = false

  presets[0]?.click()
  render()
}
