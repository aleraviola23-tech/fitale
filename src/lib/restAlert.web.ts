/**
 * Web / PWA: browsers pause pages in background (and iPhone has no local
 * notifications for web apps without a push server), so the alert is a sound
 * plus vibration (where supported) while the app is open.
 */
type AC = typeof AudioContext;
let ctx: AudioContext | null = null;

/** Must run inside a tap: unlocks audio on iOS Safari. */
export async function prepareAlerts() {
  try {
    const Ctor: AC | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;
    if (!Ctor) return;
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') await ctx.resume();
    // a silent blip keeps iOS from muting the context later
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.02);
  } catch {
    // no audio
  }
}

export async function scheduleRestAlert(_endsAt: number, _body: string) {}
export async function cancelRestAlert() {}

/** Three short rising beeps. */
export function playRestDone() {
  try {
    navigator.vibrate?.([200, 100, 200]);
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    [880, 988, 1319].forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = t0 + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 2 ? 0.45 : 0.15));
      o.connect(g).connect(ctx!.destination);
      o.start(t);
      o.stop(t + 0.5);
    });
  } catch {
    // ignore
  }
}
