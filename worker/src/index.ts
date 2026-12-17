// FITALE push server: one Durable Object per phone holds the next "rest is over"
// alarm and sends a Web Push when it fires. A singleton object keeps the VAPID keys.
import { DurableObject } from 'cloudflare:workers';

import { generateVapidKeys, sendPush } from './webpush';
import type { PushSubscription, VapidKeys } from './webpush';

interface Env {
  TIMER: DurableObjectNamespace<Timer>;
  ALLOWED_ORIGIN: string;
}

const SUBJECT = 'https://aleraviola23-tech.github.io/fitale/';
const MAX_DELAY = 30 * 60 * 1000;

type Job = { sub: PushSubscription; title: string; body: string };

export class Timer extends DurableObject<Env> {
  async vapid(): Promise<VapidKeys> {
    let keys = await this.ctx.storage.get<VapidKeys>('vapid');
    if (!keys) {
      keys = await generateVapidKeys();
      await this.ctx.storage.put('vapid', keys);
    }
    return keys;
  }

  async schedule(job: Job, at: number) {
    await this.ctx.storage.put('job', job);
    await this.ctx.storage.setAlarm(at);
  }

  async cancel() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.delete('job');
  }

  async alarm() {
    const job = await this.ctx.storage.get<Job>('job');
    if (!job) return;
    await this.ctx.storage.delete('job');
    const keys = await this.env.TIMER.get(this.env.TIMER.idFromName('vapid')).vapid();
    const res = await sendPush(job.sub, { title: job.title, body: job.body, tag: 'rest' }, keys, SUBJECT);
    if (!res.ok) console.log('push failed', res.status, await res.text());
  }
}

const isSub = (s: unknown): s is PushSubscription => {
  const x = s as PushSubscription;
  return (
    !!x &&
    typeof x.endpoint === 'string' &&
    x.endpoint.startsWith('https://') &&
    typeof x.keys?.p256dh === 'string' &&
    typeof x.keys?.auth === 'string'
  );
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGIN.split(',').map((o) => o.trim());
    const cors: Record<string, string> = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    const path = new URL(req.url).pathname;
    if (req.method === 'GET' && path === '/vapid') {
      const keys = await env.TIMER.get(env.TIMER.idFromName('vapid')).vapid();
      return json({ publicKey: keys.publicKey });
    }
    if (req.method === 'POST' && (path === '/schedule' || path === '/cancel')) {
      const body = (await req.json().catch(() => null)) as { sub?: unknown; at?: number; title?: string; body?: string } | null;
      if (!body || !isSub(body.sub)) return json({ error: 'bad subscription' }, 400);
      const stub = env.TIMER.get(env.TIMER.idFromName(`sub:${body.sub.endpoint}`));
      if (path === '/cancel') {
        await stub.cancel();
        return json({ ok: true });
      }
      const at = Number(body.at);
      if (!Number.isFinite(at) || at < Date.now() - 5000 || at > Date.now() + MAX_DELAY) return json({ error: 'bad time' }, 400);
      await stub.schedule(
        { sub: body.sub, title: String(body.title ?? 'Recupero finito').slice(0, 80), body: String(body.body ?? '').slice(0, 160) },
        at,
      );
      return json({ ok: true });
    }
    if (path === '/') return new Response('FITALE push ok', { headers: cors });
    return json({ error: 'not found' }, 404);
  },
};
