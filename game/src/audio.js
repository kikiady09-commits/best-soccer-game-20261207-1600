// All sound is synthesised with WebAudio — no audio files, no network.
// A kick is a low thump, the whistle is two square tones, a goal is a swell
// of filtered noise (the crowd), a click is a short blip. Everything is
// guarded: if the browser has no AudioContext, the game stays silent.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Call from a user gesture at least once, so later sounds may play. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function noise(seconds, volume, filterFreq, when = 0) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.25, seconds / 2));
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + seconds);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.25);
    },
    kick(power = 1) {
      noise(0.09, 0.5 * power, 320);
      tone(120, 0.12, 'sine', 0.5 * power);
    },
    bounce() {
      tone(180, 0.06, 'sine', 0.2);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.28, 'square', 0.12, i * 0.36);
        tone(2480, 0.28, 'square', 0.08, i * 0.36);
      }
    },
    goalCheer() {
      noise(1.8, 0.55, 900);
      noise(1.2, 0.3, 2400, 0.15);
      tone(523, 0.5, 'triangle', 0.12, 0.1);
      tone(659, 0.5, 'triangle', 0.12, 0.25);
      tone(784, 0.7, 'triangle', 0.14, 0.4);
    },
    fullTime() {
      // Three blasts: the full-time whistle.
      for (let i = 0; i < 3; i += 1) {
        tone(2350, i === 2 ? 0.55 : 0.3, 'square', 0.12, i * 0.42);
      }
    },
  };
}
