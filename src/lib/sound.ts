let context: AudioContext | undefined;

/** 공이 나올 때 나는 짧은 소리. 번호가 클수록 높다. */
export function playPop(number: number) {
  context ??= new AudioContext();
  const start = context.currentTime;
  const oscillator = context.createOscillator(), gain = context.createGain();
  const pitch = 320 + number * 9;
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(pitch, start);
  oscillator.frequency.exponentialRampToValueAtTime(pitch * 1.7, start + 0.07);
  gain.gain.setValueAtTime(0.16, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.2);
}
