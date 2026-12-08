import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import webPush from 'npm:web-push@3.6.7';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const origin = 'https://freedomsystem.net';
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

async function vapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  let row = await admin.from('class_push_config').select('vapid').eq('id', 1).maybeSingle();
  if (row.error) throw row.error;
  if (row.data) return row.data.vapid;
  const { error } = await admin.from('class_push_config').upsert(
    { id: 1, vapid: webPush.generateVAPIDKeys() }, { onConflict: 'id', ignoreDuplicates: true },
  );
  if (error) throw error;
  row = await admin.from('class_push_config').select('vapid').eq('id', 1).single();
  if (row.error) throw row.error;
  return row.data?.vapid;
}

function validSubscription(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null) {
  try {
    if (!sub || !sub.endpoint || sub.endpoint.length > 1500) return false;
    const url = new URL(sub.endpoint);
    const host = url.hostname;
    const trusted = host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com' ||
      host.endsWith('.push.apple.com') || host === 'web.push.apple.com' || host.endsWith('.notify.windows.com');
    return trusted && url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      /^[\w-]{87}$/.test(sub.keys?.p256dh || '') && /^[\w-]{22}$/.test(sub.keys?.auth || '');
  } catch {
    return false;
  }
}

function classDate(iso: string) {
  const time = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(time);
  const date = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${date.year}-${date.month}-${date.day}`;
}

async function deliver(entry: { id: string; title: string; opens_at: string }) {
  const keys = await vapidKeys();
  const when = new Intl.DateTimeFormat('es-VE', {
    timeZone: 'America/Caracas', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(entry.opens_at));
  const payload = JSON.stringify({
    title: 'Nueva clase de Freedom System',
    body: `${entry.title} · ${when} (Caracas)`,
    day: classDate(entry.opens_at), tag: entry.id,
  });
  let cursor = '';
  while (true) {
    const { data, error } = await admin.from('class_push_subscriptions').select('endpoint,keys')
      .gt('endpoint', cursor).order('endpoint').limit(25);
    if (error) throw error;
    if (!data?.length) return;
    await Promise.all(data.map(async subscription => {
      if (!validSubscription(subscription)) return;
      try {
        await webPush.sendNotification(subscription, payload, {
          vapidDetails: { subject: origin + '/app/', ...keys }, TTL: 14400, timeout: 6000,
        });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await admin.from('class_push_subscriptions').delete().eq('endpoint', subscription.endpoint);
        } else console.warn('Class notification rejected', status);
      }
    }));
    cursor = data.at(-1)!.endpoint;
  }
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond({ error: 'method' }, 405);
  try {
    const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return respond({ error: 'session' }, 401);
    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user || user.is_anonymous) return respond({ error: 'session' }, 401);
    const body = await request.json();

    if (body.action === 'key') return respond({ publicKey: (await vapidKeys()).publicKey });
    if (body.action === 'subscribe') {
      if (!validSubscription(body.subscription)) return respond({ error: 'subscription' }, 400);
      const { endpoint, keys } = body.subscription;
      const { error } = await admin.from('class_push_subscriptions').upsert({ endpoint, keys, user_id: user.id });
      if (error) throw error;
      return respond({ subscribed: true });
    }
    if (body.action === 'unsubscribe') {
      if (typeof body.endpoint !== 'string' || body.endpoint.length > 1500) return respond({ error: 'subscription' }, 400);
      const { error } = await admin.from('class_push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', body.endpoint);
      if (error) throw error;
      return respond({ subscribed: false });
    }
    if (body.action !== 'publish') return respond({ error: 'action' }, 400);

    const role = await admin.from('class_schedulers').select('user_id').eq('user_id', user.id).maybeSingle();
    if (role.error) throw role.error;
    if (!role.data) return respond({ error: 'role' }, 403);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const start = Date.parse(body.start), end = Date.parse(body.end);
    if (!title || title.length > 80 || start <= Date.now() || !(end > start) ||
      !/^[a-f\d-]{36}$/i.test(body.id || '')) return respond({ error: 'class' }, 400);

    const { data, error } = await admin.from('trading_classes').upsert({
      id: body.id, title, opens_at: new Date(start).toISOString(), closes_at: new Date(end).toISOString(),
    }, { onConflict: 'id', ignoreDuplicates: true }).select('id,title,opens_at').maybeSingle();
    if (error) throw error;
    if (data) EdgeRuntime.waitUntil(deliver(data).catch(() => console.error('Class notification processing failed')));
    return respond({ id: body.id });
  } catch {
    return respond({ error: 'server' }, 500);
  }
});
