export const config = { runtime: 'edge' };

export default async function handler(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  const requestedDistance = Number(url.searchParams.get('dist') || '35');

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return json({ error: 'Valid lat and lon values are required' }, 400);
  }

  const dist = Math.max(1, Math.min(250, Number.isFinite(requestedDistance) ? requestedDistance : 35));
  const endpoint = `https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${dist}`;

  const upstream = await fetchWithTimeout(endpoint);
  if (!upstream.ok) {
    const text = await upstream.text().catch(() => '');
    return json({ ac: [], feed: 'adsb.lol', error: `ADS-B lookup failed (HTTP ${upstream.status})`, detail: text.slice(0, 300) }, 502);
  }

  const payload: unknown = await upstream.json().catch(() => null);
  const ac = extractAircraft(payload);

  return json({ ac, feed: 'adsb.lol' }, 200);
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
