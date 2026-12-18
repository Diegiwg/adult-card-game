// ===== SONS PIXEL (WebAudio, sem arquivos externos) =====
(function () {
  let audioCtx = null;

  function getContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function tone(ctx, freq, duration, delay, type, volume) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + (delay || 0);
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume || 0.035, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  const PATTERNS = {
    reveal: [[660, 0.06, 0], [880, 0.08, 0.06]],
    complete: [[523, 0.06, 0], [659, 0.06, 0.06], [784, 0.11, 0.12]],
    skip: [[330, 0.08, 0, 'triangle'], [220, 0.12, 0.08, 'triangle']],
    win: [[523, 0.09, 0], [659, 0.09, 0.09], [784, 0.09, 0.18], [1046, 0.2, 0.27]],
    toggle: [[740, 0.06, 0]],
    error: [[180, 0.12, 0, 'sawtooth'], [150, 0.16, 0.12, 'sawtooth']]
  };

  function play(name) {
    try {
      if (typeof loadSettings === 'function' && !loadSettings().sounds) return;
      const ctx = getContext();
      if (!ctx) return;
      const pattern = PATTERNS[name] || PATTERNS.toggle;
      for (const [freq, duration, delay, type] of pattern) {
        tone(ctx, freq, duration, delay, type || 'square');
      }
    } catch {
      // som é só enfeite; nunca deve quebrar o jogo
    }
  }

  function unlock() {
    getContext();
  }

  document.addEventListener('pointerdown', unlock, { once: true });

  window.GameSounds = { play, unlock };
})();
