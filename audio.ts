// All voices are synthesized locally, after the visitor enables sound.
function makeScore(ctx: AudioContext) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  const air = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const samples = air.getChannelData(channel)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }

  // Detuned pairs breathe slowly around an open fifth.
  for (const [hz, level] of [[49, .019], [97.91, .012], [98.15, .011],
    [146.8, .006], [147.02, .004], [220, .003]]) {
    const voice = ctx.createOscillator()
    const gain = ctx.createGain()
    voice.frequency.value = hz
    gain.gain.value = level
    voice.connect(gain).connect(master)
    voice.start()
  }

  // A filtered burst and a pitched transient share the same envelope.
  function note(
    type: 'air' | 'tone', from: number, to: number, amplitude: number, length: number,
    delay = 0, attack = .002,
  ) {
    const start = ctx.currentTime + delay
    const end = start + length
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(amplitude, start + attack)
    gain.gain.exponentialRampToValueAtTime(.0001, end)
    gain.connect(master)

    let source: AudioScheduledSourceNode
    let frequency: AudioParam
    if (type === 'air') {
      const noise = ctx.createBufferSource()
      noise.buffer = air
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.Q.value = .76
      noise.connect(band).connect(gain)
      frequency = band.frequency
      source = noise
    } else {
      const voice = ctx.createOscillator()
      voice.connect(gain)
      frequency = voice.frequency
      source = voice
    }
    frequency.setValueAtTime(from, start)
    frequency.exponentialRampToValueAtTime(to, end)
    source.start(start)
    source.stop(end)
  }

  function openCan() {
    note('air', 3700, 1200, .32, .078)
    note('tone', 1650, 1480, .088, .083)
    note('tone', 3570, 3360, .049, .21, .043)
    note('tone', 450, 125, .12, .105, .05)
    note('air', 7400, 2400, .194, 1.83, .05, .024)
    note('air', 1450, 660, .155, .7, .052, .059)
    for (let i = 0; i < 11; i++) {
      const pitch = 610 + Math.random() * 1970
      note('tone', pitch, pitch * 2.1, .017, .043, .14 + i * .071 + Math.random() * .06)
    }
  }

  let previous = NaN
  let lastCue = -1
  function update(p: number) {
    const before = previous
    previous = p
    // Ignore jumps, suppress jitter across cue points and let the water
    // movement follow the spin in either direction.
    if (Math.abs(p - before) > 1 || ctx.currentTime - lastCue < .28) return
    if ((before < .28 && p >= .28) || (before > 1.21 && p <= 1.21)) {
      note('air', 530, 120, .2, 1.32, 0, .31)
      note('air', 2700, 6600, .086, 1.53, .11, .29)
      note('tone', 133, 41, .057, 1.28, 0, .26)
    } else if (before < .86 && p >= .86) {
      note('tone', 184, 55, .108, .159)
      note('air', 1190, 180, .105, .095)
    } else if (before < 2.6 && p >= 2.6) {
      openCan()
    } else if (before < 4.5 && p >= 4.5) {
      // Cricket bat impact and the short echo from the opposite wall.
      note('air', 2100, 540, .29, .097)
      note('tone', 585, 352, .156, .106)
      note('tone', 259, 163, .096, .162)
      note('air', 1280, 540, .087, .38, .093)
      note('tone', 530, 412, .027, .144, .093)
    } else if (before < 6.65 && p >= 6.65) {
      note('tone', 172, 49, .102, 1.6, 0, .085)
      note('air', 5500, 1300, .068, 1.92, 0, .29)
    } else return
    lastCue = ctx.currentTime
  }

  return { master, update, ctx }
}

export class Soundtrack {
  private score?: ReturnType<typeof makeScore>

  async enable() {
    const score = this.score ??= makeScore(new AudioContext())
    try {
      await score.ctx.resume()
      if (this.score === score) score.master.gain.setTargetAtTime(.78, score.ctx.currentTime, .14)
    } catch (error) {
      if (this.score === score) this.dispose()
      throw error
    }
  }

  update(progress: number) {
    this.score?.update(progress)
  }

  disable() {
    const score = this.score
    if (!score) return
    this.score = undefined
    score.master.gain.setTargetAtTime(0, score.ctx.currentTime, .014)
    window.setTimeout(() => void score.ctx.close(), 120)
  }

  dispose() {
    void this.score?.ctx.close()
    this.score = undefined
  }
}
