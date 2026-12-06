export default async function handler(req: { url: string }) {
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'content-type': 'application/json', 'allow': 'GET' }
    });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().toUpperCase();

  if (!q || q.length > 12) {
    return json({ error: 'Enter a callsign, registration, or ICAO hex ID' }, 400);
  }

  // Try callsign first, then registration and hex using the publicly available adsb.lol API.
  const keys = hexOrRegistration(q);
  let payload: unknown = null;
  let upstreamStatus = 502;

  for (const key of keys) {
    const endpoint = key.type === 'callsign'
      ? `https://api.adsb.lol/v2/callsign/${encodeURIComponent(key.value)}`
      : `https://api.adsb.lol/v2/hex/${encodeURIComponent(key.value)}`;

    const upstream = await fetchWithTimeout(endpoint);
    upstreamStatus = upstream.status;

    if (upstream.ok) {
      payload = await upstream.json().catch(() => null);
      if (payload) break;
    }
  }

  const aircraft = extractAircraft(payload).filter((a) => {
    const flight = String(a.flight || a.callsign || '').trim().toUpperCase();
    const reg = String(a.r || a.reg || '').trim().toUpperCase();
    const hex = String(a.hex || '').trim().toUpperCase();
    return flight === q || reg === q || hex === q;
  });

  if (aircraft.length === 0) {
    return json({ ac: [], feed: 'adsb.lol', error: upstreamStatus === 404 ? 'No active aircraft found' : 'No match found' }, 200);
  }

  const ac = aircraft[0];
  return json({ ac: [ac], feed: 'adsb.lol' }, 200);
}

function hexOrRegistration(q: string): Array<{ type: 'callsign' | 'hex'; value: string }> {
  const keys: Array<{ type: 'callsign' | 'hex'; value: string }> = [];

  if (/^[0-9A-F]{6}$/.test(q)) {
    keys.push({ type: 'hex', value: q });
  }

  keys.push({ type: 'callsign', value: q });

  if (/^[A-Z0-9-]{2,10}$/.test(q) && !/^[-0-9]+$/.test(q)) {
    keys.push({ type: 'hex', value: q });
  }

  return keys;
}

function extractAircraft(payload: unknown): any[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const object = payload as { ac?: unknown; aircraft?: unknown };
    if (Array.isArray(object.ac)) return object.ac;
    if (Array.isArray(object.aircraft)) return object.aircraft;
  }
  return [];
}

async function fetchWithTimeout(endpoint: string): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    return await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        accept: 'application/json',
        'user-agent': 'UK-Airband-Lookup/1.0'
      },
      signal: controller.signal,
      cache: 'no-store'
    });
  } finally {
    clearTimeout(timeout);
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*'
    }
  });
}
