// Web Audio API synthesized emergency siren for zero-dependency demo reliability

let audioCtx: AudioContext | null = null;
let oscillator: OscillatorNode | null = null;
let lfo: OscillatorNode | null = null;
let gainNode: GainNode | null = null;
let playing = false;

export function isSirenPlaying(): boolean {
  return playing;
}

export function startEmergencySiren(): boolean {
  if (playing) return true;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return false;

    audioCtx = new AudioContextCtor();
    oscillator = audioCtx.createOscillator();
    lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    gainNode = audioCtx.createGain();

    // High-attention alternating alert sweep between ~680Hz and ~980Hz
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(830, audioCtx.currentTime);

    lfo.type = 'triangle';
    lfo.frequency.setValueAtTime(2.6, audioCtx.currentTime);
    lfoGain.gain.setValueAtTime(160, audioCtx.currentTime);

    // Controlled volume so demo is clearly audible without clipping
    gainNode.gain.setValueAtTime(0.14, audioCtx.currentTime);

    lfo.connect(lfoGain);
    lfoGain.connect(oscillator.frequency);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    lfo.start();
    playing = true;
    return true;
  } catch {
    stopEmergencySiren();
    return false;
  }
}

export function stopEmergencySiren(): void {
  playing = false;
  try {
    oscillator?.stop();
    lfo?.stop();
    oscillator?.disconnect();
    lfo?.disconnect();
    gainNode?.disconnect();
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close();
    }
  } catch {
    // Ignore cleanup errors
  } finally {
    oscillator = null;
    lfo = null;
    gainNode = null;
    audioCtx = null;
  }
}

export function playArrivalReminderChime(isUrgent = false): void {
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;

    const ctx = new AudioContextCtor();
    const now = ctx.currentTime;
    const notes = isUrgent ? [659.25, 880, 987.77] : [587.33, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.16;
      const duration = 0.24;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(isUrgent ? 0.095 : 0.075, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + duration + 0.02);
    });

    window.setTimeout(() => {
      if (ctx.state !== 'closed') {
        void ctx.close();
      }
    }, 850);
  } catch {
    // Ignore browser autoplay or Web Audio blocks gracefully
  }
}
