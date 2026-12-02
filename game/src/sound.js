// Letterfall — tiny synthesized sounds, no audio files: a blip per tile, a little
// arpeggio for a word, a deeper chime for a cascade. WebAudio only; silent when
// the AudioContext cannot start (the page still plays fine).
export function createSound() {
  let context = null;
  let muted = false;

  function audio() {
    if (muted) return null;
    try {
      if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
      if (context.state === 'suspended') void context.resume();
      return context;
    } catch {
      return null;
    }
  }

  function tone(freq, at, dur, type = 'sine', gain = 0.06) {
    const ctx = audio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime + at);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur);
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    // One tile joins the path: pitch climbs with the word's length.
    tick(step) { tone(440 + step * 40, 0, 0.08, 'sine', 0.05); },
    // A valid word lands: three rising notes.
    word() { tone(523, 0, 0.1); tone(659, 0.08, 0.1); tone(784, 0.16, 0.16); },
    // The board says no: a low buzz.
    miss() { tone(160, 0, 0.16, 'sawtooth', 0.04); },
    // A cascade clears on its own: a bright chime.
    cascade() { tone(880, 0, 0.12); tone(1174, 0.07, 0.2, 'sine', 0.05); },
    // The round ends: a short closing phrase.
    over() { tone(392, 0, 0.14); tone(330, 0.14, 0.14); tone(262, 0.28, 0.24); },
  };
}
