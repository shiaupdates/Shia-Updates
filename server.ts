import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getIstTodayDateStr,
  validateEventDatesPayload,
  type EventDatesPayloadInput,
} from './src/utils/eventDateValidation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface GeocodeAddressComponent {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface GeocodeV4Result {
  placeId?: string;
  formattedAddress?: string;
  addressComponents?: GeocodeAddressComponent[];
  types?: string[];
}

interface GeocodeV4Response {
  results?: GeocodeV4Result[];
  error?: {
    code?: number;
    status?: string;
    message?: string;
  };
}

function getMapsApiKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

function extractCityFromComponents(components: GeocodeAddressComponent[] = []): string {
  const priorityTypes = [
    'locality',
    'postal_town',
    'administrative_area_level_3',
    'administrative_area_level_2',
    'sublocality_level_1',
    'administrative_area_level_1',
  ];

  for (const targetType of priorityTypes) {
    const match = components.find((comp) => comp.types?.includes(targetType));
    const text = (match?.longText || match?.shortText || '').trim();
    if (text) {
      return text.replace(/\s+District$/i, '').slice(0, 80);
    }
  }
  return '';
}

function extractAreaFromComponents(components: GeocodeAddressComponent[] = []): string {
  const areaTypes = ['sublocality_level_1', 'sublocality', 'neighborhood', 'route'];
  for (const targetType of areaTypes) {
    const match = components.find((comp) => comp.types?.includes(targetType));
    const text = (match?.longText || match?.shortText || '').trim();
    if (text) return text;
  }
  return '';
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '256kb' }));

  // Expose browser Maps JS key if injected only into server runtime env
  app.get('/api/maps/config', (_req: Request, res: Response) => {
    const apiKey = getMapsApiKey();
    res.json({ apiKey });
  });

  // Server-side proxy for Google Maps Geocoding API v4 reverse geocoding (avoids CORS CF1)
  app.get('/api/maps/reverse-geocode', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Invalid latitude or longitude coordinates.' });
      return;
    }

    const apiKey = getMapsApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured.' });
      return;
    }

    try {
      const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      url.searchParams.set('location.latitude', String(lat));
      url.searchParams.set('location.longitude', String(lng));
      url.searchParams.set('languageCode', 'en');

      const forwardHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'results.placeId,results.formattedAddress,results.addressComponents,results.types',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      };

      const referer = req.get('referer') || req.get('origin');
      if (referer) {
        forwardHeaders.Referer = referer;
      }

      const apiRes = await fetch(url.toString(), {
        method: 'GET',
        headers: forwardHeaders,
      });

      const data = (await apiRes.json().catch(() => ({}))) as GeocodeV4Response;

      if (apiRes.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
        res.status(429).json({
          error: 'Google Maps quota exceeded.',
          status: 'RESOURCE_EXHAUSTED',
        });
        return;
      }

      if (!apiRes.ok) {
        res.status(apiRes.status).json({
          error: data?.error?.message || `Reverse geocoding failed (${apiRes.status})`,
          status: data?.error?.status || 'ERROR',
        });
        return;
      }

      const primary = data.results?.[0];
      if (!primary) {
        res.json({
          formattedAddress: '',
          city: '',
          area: '',
          placeId: '',
        });
        return;
      }

      const city = extractCityFromComponents(primary.addressComponents);
      const area = extractAreaFromComponents(primary.addressComponents);

      res.json({
        formattedAddress: (primary.formattedAddress || '').trim(),
        city,
        area,
        placeId: primary.placeId || '',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach reverse geocoding service.',
      });
    }
  });

  // Admin audit metadata (captures request IP for security/activity logs)
  app.get('/api/admin/audit-meta', (req: Request, res: Response) => {
    const forwarded = req.headers['x-forwarded-for'];
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.socket?.remoteAddress || '127.0.0.1';
    res.json({
      ip: String(rawIp || '127.0.0.1').trim().slice(0, 64),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 120),
    });
  });

  app.get('/api/time/today', (_req: Request, res: Response) => {
    res.json({
      todayIst: getIstTodayDateStr(),
      timezone: 'Asia/Kolkata',
    });
  });

  app.post('/api/events/validate-dates', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const payload: EventDatesPayloadInput = {
      kind: body.kind === 'inteqal' ? 'inteqal' : 'event',
      categoryId: typeof body.categoryId === 'string' ? body.categoryId : undefined,
      categoryName: typeof body.categoryName === 'string' ? body.categoryName : undefined,
      eventDate: typeof body.eventDate === 'string' ? body.eventDate : undefined,
      endDate: typeof body.endDate === 'string' ? body.endDate : undefined,
      expiredDate: typeof body.expiredDate === 'string' ? body.expiredDate : undefined,
      burialDate: typeof body.burialDate === 'string' ? body.burialDate : undefined,
      todayIst: getIstTodayDateStr(),
    };

    const result = validateEventDatesPayload(payload);
    if (!result.valid) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';

    if (hmrDisabled) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (typeof document === 'undefined' || linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  if (linkSheetsMap.has(id)) {
    document
      .querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]')
      .forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) {
  close() {}
}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: hmrDisabled
        ? { middlewareMode: true, ws: false, allowedHosts: true }
        : { middlewareMode: true, allowedHosts: true, ws: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Shia Updates server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
