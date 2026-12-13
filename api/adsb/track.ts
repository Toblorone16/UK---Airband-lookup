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

  const queryValue = req.query.q;
  const query = (Array.isArray(queryValue) ? queryValue[0] : queryValue || '').trim().toUpperCase();
  if (!query || query.length > 12 || !/^[A-Z0-9-]+$/.test(query)) {
    return res.status(400).json({ error: 'Enter a callsign, registration, or ICAO hex ID' });
  }

  const endpoint = lookupEndpoint(query);
  try {
    const upstream = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    });

    if (upstream.status === 404) {
      return res.status(200).json({ ac: [], feed: 'adsb.lol', error: 'No active aircraft found' });
    }
    if (!upstream.ok) {
      return res.status(502).json({ ac: [], feed: 'adsb.lol', error: `ADS-B provider returned HTTP ${upstream.status}` });
    }

    const payload: unknown = await upstream.json();
    const matches = extractAircraft(payload).filter((aircraft) => matchesQuery(aircraft, query));
    return res.status(200).json({ ac: matches.slice(0, 5), feed: 'adsb.lol' });
  } catch (error) {
    console.error('ADS-B callsign lookup failed:', error);
    return res.status(502).json({ ac: [], feed: 'adsb.lol', error: 'Could not reach the ADS-B provider' });
  }
}

function lookupEndpoint(query: string): string {
  let type: 'hex' | 'reg' | 'callsign' = 'callsign';
  if (/^[0-9A-F]{6}$/.test(query)) type = 'hex';
  else if (query.includes('-') || /^N[0-9A-Z]{2,6}$/.test(query)) type = 'reg';

  return `https://api.adsb.lol/v2/${type}/${encodeURIComponent(query)}`;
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

function matchesQuery(aircraft: Aircraft, query: string): boolean {
  const normalize = (value: unknown) => String(value || '').trim().toUpperCase().replace(/\s+/g, '');
  return [aircraft.flight, aircraft.callsign, aircraft.r, aircraft.reg, aircraft.hex]
    .some((value) => normalize(value) === query);
}
