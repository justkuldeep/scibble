import { create } from "zustand";
import type { Output, State } from "@game/shared";

export const useSound = create<{ muted: boolean }>(() => ({
  muted: localStorage.scibbleMuted === "true",
}));
let context: AudioContext | undefined;
let output: GainNode | undefined;

// Browsers require user activation before audio can start.
function unlock() {
  if (useSound.getState().muted || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.connect(context.destination);
    }
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    // Gameplay is still available if the device has no audio output.
  }
}
window.addEventListener("pointerdown", unlock);
window.addEventListener("keydown", unlock);

const cues = {
  join: [440, 554],
  leave: [392, 294],
  start: [392, 523],
  correct: [523, 659, 784],
  close: [440, 494],
  tick: [660],
  time: [392, 330, 262],
  win: [523, 659, 784, 1047, 988, 1047],
  reaction: [698],
};
let lastPop = -Infinity;
export function play(cue: keyof typeof cues) {
  if (
    !context ||
    !output ||
    context.state !== "running" ||
    useSound.getState().muted ||
    document.hidden
  )
    return;
  const ctx = context,
    bus = output;
  if (cue === "reaction") {
    if (ctx.currentTime - lastPop < 0.35) return;
    lastPop = ctx.currentTime;
  }
  const short = cue === "tick" || cue === "reaction";
  cues[cue].forEach((frequency, index) => {
    const start = ctx.currentTime + index * (cue === "win" ? 0.135 : 0.085);
    const end = start + (short ? 0.09 : 0.26);
    const wave = ctx.createOscillator(),
      gain = ctx.createGain();
    wave.frequency.setValueAtTime(frequency, start);
    if (cue === "reaction")
      wave.frequency.exponentialRampToValueAtTime(1047, end);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(short ? 0.035 : 0.075, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    wave.connect(gain).connect(bus);
    wave.start(start);
    wave.stop(end);
  });
}
export function toggleSound() {
  const muted = !useSound.getState().muted;
  useSound.setState({ muted });
  localStorage.scibbleMuted = String(muted);
  if (!muted) unlock();
  if (output && context)
    output.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.005);
  if (!muted) play("join");
}
export function roomSound(
  key: keyof Output,
  prev: State | undefined,
  room: State,
) {
  if (!prev || prev.code !== room.code || key === "sync:state") return;
  if (key === "game:finished") play("win");
  else if (key === "turn:drawing") play("start");
  else if (key === "guess:correct") play("correct");
  else if (key === "turn:ended" && room.reason === "Time is up") play("time");
  else {
    const online = (s: State) => s.players.filter((p) => p.connected).length;
    const delta = online(room) - online(prev);
    if (delta) play(delta > 0 ? "join" : "leave");
  }
}
