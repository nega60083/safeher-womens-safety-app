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
