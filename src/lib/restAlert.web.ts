/**
 * Web / PWA alert at the end of the rest:
 * - while the app is open: three beeps + vibration (where supported);
 * - in background / other apps: a Web Push sent by the ALEFIT push server
 *   (Cloudflare Worker, see /worker). On iPhone this needs the app added to the
 *   Home screen (iOS 16.4+) and notifications allowed.
 */
type AC = typeof AudioContext;
let ctx: AudioContext | null = null;

const PUSH_URL = (process.env.EXPO_PUBLIC_PUSH_URL ?? '').replace(/\/$/, '');
let subPromise: Promise<PushSubscription | null> | null = null;
let lastSub: PushSubscription | null = null;

const pushSupported = () =>
  !!PUSH_URL && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** service worker lives next to the manifest (handles the /fitale/ sub-path on GitHub Pages) */
function swUrl() {
  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  return manifest ? new URL('sw.js', manifest.href).href : new URL('/sw.js', location.href).href;
}

function b64ToBytes(s: string) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function subscribe(): Promise<PushSubscription | null> {
  try {
    if (Notification.permission !== 'granted') return null;
    const reg = await navigator.serviceWorker.register(swUrl(), { scope: new URL('.', swUrl()).pathname });
    await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (existing) return existing;
    const { publicKey } = (await (await fetch(`${PUSH_URL}/vapid`)).json()) as { publicKey: string };
    return await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
  } catch (e) {
    console.warn('push subscribe failed', e);
    return null;
  }
}

/** Must run inside a tap: unlocks audio on iOS Safari and asks for notification permission. */
export function prepareAlerts() {
  // permission prompt has to start synchronously inside the tap on iOS
  if (pushSupported() && !subPromise) {
    const perm = Notification.permission === 'default' ? Notification.requestPermission() : Promise.resolve(Notification.permission);
    subPromise = perm.then((p) => (p === 'granted' ? subscribe() : null)).then((s) => (lastSub = s));
  }
  try {
    const Ctor: AC | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;
    if (!Ctor) return;
    ctx ??= new Ctor();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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

async function currentSub() {
  if (!pushSupported()) return null;
  if (!subPromise && Notification.permission === 'granted') subPromise = subscribe().then((s) => (lastSub = s));
  return subPromise ? subPromise : null;
}

const post = (path: string, payload: object) =>
  fetch(`${PUSH_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  });

export async function scheduleRestAlert(endsAt: number, body: string) {
  const sub = await currentSub();
  if (!sub || endsAt - Date.now() < 2000) return;
  await post('/schedule', { sub: sub.toJSON(), at: endsAt, title: 'Recupero finito ⏱', body }).catch(() => {});
}

export async function cancelRestAlert() {
  if (!lastSub) return;
  await post('/cancel', { sub: lastSub.toJSON() }).catch(() => {});
}

/** Three short rising beeps. */
export function playRestDone() {
  try {
    navigator.vibrate?.([200, 100, 200]);
    if (!ctx) return;
    const c = ctx;
    const t0 = c.currentTime + 0.02;
    [880, 988, 1319].forEach((f, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = t0 + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 2 ? 0.45 : 0.15));
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 0.5);
    });
  } catch {
    // ignore
  }
}

/** Short state of the rest notification, for the Profile screen. */
export function alertStatus(): string {
  if (!pushSupported()) {
    const standalone = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;
    return standalone || !PUSH_URL
      ? 'Non disponibile su questo dispositivo: suona e vibra solo ad app aperta.'
      : "Per le notifiche apri ALEFIT dall'icona sulla schermata Home.";
  }
  if (Notification.permission === 'denied') return 'Bloccate: attivale in Impostazioni → Notifiche → ALEFIT.';
  if (Notification.permission === 'granted') return 'Attive: ti avviso anche con il telefono bloccato.';
  return 'Non ancora attive: tocca Prova e scegli Consenti.';
}

/** Asks for permission if needed (must run inside a tap) and sends a test in a few seconds. */
export async function testRestAlert(): Promise<boolean> {
  prepareAlerts();
  const sub = await currentSub();
  if (!sub) return false;
  await post('/schedule', {
    sub: sub.toJSON(),
    at: Date.now() + 5000,
    title: 'Recupero finito ⏱',
    body: 'Prova: inizia la serie 1!',
  }).catch(() => {});
  return true;
}
