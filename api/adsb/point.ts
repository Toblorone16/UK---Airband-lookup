type QueryValue = string | string[] | undefined;
type VercelRequest = { method?: string; query: Record<string, QueryValue> };
type VercelResponse = {
  status(code: number): VercelResponse;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
};

type Aircraft = Record<string, unknown>;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const getNumber = (key: string) => {
    const value = req.query[key];
    const raw = Array.isArray(value) ? value[0] : value;
    if (raw === undefined || raw.trim() === '') return NaN;
    return Number(raw);
  };
  const lat = getNumber('lat');
  const lon = getNumber('lon');
  const requestedDistance = getNumber('dist') || 35;

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: 'Valid lat and lon values are required' });
  }

  const distance = Math.max(1, Math.min(250, requestedDistance));
  const endpoint = `https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${distance}`;

  try {
    const upstream = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    });
    if (!upstream.ok) {
      const detail = (await upstream.text().catch(() => '')).slice(0, 300);
      return res.status(502).json({ ac: [], feed: 'adsb.lol', error: `ADS-B provider returned HTTP ${upstream.status}`, detail });
    }

    const payload: unknown = await upstream.json();
    return res.status(200).json({ ac: extractAircraft(payload), feed: 'adsb.lol' });
  } catch (error) {
    console.error('ADS-B nearby aircraft lookup failed:', error);
    return res.status(502).json({ ac: [], feed: 'adsb.lol', error: 'Could not reach the ADS-B provider' });
  }
}

function extractAircraft(payload: unknown): Aircraft[] {
  if (!payload || typeof payload !== 'object') return [];
  const aircraft = (payload as { ac?: unknown }).ac;
  if (!Array.isArray(aircraft)) return [];
  return aircraft
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map(normalizeAircraft);
}

function normalizeAircraft(aircraft: Aircraft): Aircraft {
  const normalized = { ...aircraft };
  for (const key of ['lat', 'lon', 'alt_baro', 'alt_geom', 'gs', 'track', 'baro_rate', 'geom_rate']) {
    if (typeof aircraft[key] === 'string' && aircraft[key] !== 'ground') {
      const number = Number(aircraft[key]);
      normalized[key] = Number.isFinite(number) ? number : aircraft[key];
    }
  }
  return normalized;
}
