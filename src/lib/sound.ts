// Small synthesized sounds (Web Audio), so there are no audio files to ship.
// Browsers only allow audio after a click, so the first sound is made from a button press.
export type SoundName = "start" | "reset" | "complete" | "tick" | "go";

const KEY = "kaizen:sound";
let ctx: AudioContext | null = null;

export function isSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // storage blocked: the choice only lasts until reload
  }
}

// [frequency in Hz, start offset in s, length in s]
const NOTES: Record<SoundName, [number, number, number][]> = {
  start: [
    [660, 0, 0.09],
    [880, 0.09, 0.14],
  ],
  reset: [
    [440, 0, 0.09],
    [294, 0.09, 0.14],
  ],
  // the 3, 2, 1 before a timer starts: a short beep per number, a higher one on go
  tick: [[587, 0, 0.1]],
  go: [
    [880, 0, 0.1],
    [1175, 0.1, 0.25],
  ],
  complete: [
    [523, 0, 0.16],
    [659, 0.16, 0.16],
    [784, 0.32, 0.16],
    [1047, 0.48, 0.45],
  ],
};

export function playSound(name: SoundName) {
  if (typeof window === "undefined" || !isSoundOn()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    for (const [freq, at, len] of NOTES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(0.07, now + at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + at);
      osc.stop(now + at + len + 0.02);
    }
  } catch {
    // no audio support: stay silent
  }
}
