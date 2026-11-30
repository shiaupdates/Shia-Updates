import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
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

  function resolvePaymentGatewayStatus() {
    const razorpayKeyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const razorpayKeySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    const stripeSecretKey = (process.env.STRIPE_SECRET_KEY || '').trim();

    if (razorpayKeyId && razorpayKeySecret) {
      return {
        configured: true,
        provider: 'razorpay' as const,
        publicKey: razorpayKeyId,
        reason: 'Razorpay payment gateway configured.',
      };
    }
    if (stripeSecretKey) {
      return {
        configured: true,
        provider: 'stripe' as const,
        publicKey: null,
        reason: 'Stripe payment gateway configured.',
      };
    }
    return {
      configured: false,
      provider: null,
      publicKey: null,
      reason:
        'No live payment gateway credentials are configured on the server. Connect Razorpay (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) or Stripe (STRIPE_SECRET_KEY) to enable live event publishing payments.',
      requiredEnv: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
    };
  }

  // Payment Gateway Status (never exposes secret keys)
  app.get('/api/payments/config', (_req: Request, res: Response) => {
    res.json(resolvePaymentGatewayStatus());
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

  // Create server-verified payment order (returns 503 if no gateway is configured)
  app.post('/api/payments/create-order', async (req: Request, res: Response) => {
    const status = resolvePaymentGatewayStatus();
    if (!status.configured) {
      res.status(503).json({
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        error: status.reason,
        requiredEnv: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
      });
      return;
    }

    const body = (req.body || {}) as {
      amountInr?: unknown;
      eventTitle?: unknown;
      categoryName?: unknown;
      paymentMethod?: unknown;
    };
    const amountInr = Number(body.amountInr);
    if (!Number.isFinite(amountInr) || amountInr < 1 || amountInr > 100000) {
      res.status(400).json({ error: 'Invalid payable amount.' });
      return;
    }

    if (status.provider === 'razorpay') {
      const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
      const amountPaise = Math.round(amountInr * 100);

      try {
        const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: `shiaupd_${Date.now()}`,
            notes: {
              eventTitle: String(body.eventTitle || '').slice(0, 100),
              categoryName: String(body.categoryName || '').slice(0, 60),
              preferredMethod: String(body.paymentMethod || 'upi').slice(0, 20),
            },
          }),
        });
        const orderData = (await orderRes.json().catch(() => ({}))) as {
          id?: string;
          amount?: number;
          currency?: string;
          error?: { description?: string };
        };
        if (!orderRes.ok || !orderData.id) {
          res.status(502).json({
            code: 'GATEWAY_ORDER_FAILED',
            error: orderData?.error?.description || 'Unable to create Razorpay order.',
          });
          return;
        }
        res.json({
          provider: 'razorpay',
          keyId,
          orderId: orderData.id,
          amountPaise: orderData.amount ?? amountPaise,
          currency: orderData.currency || 'INR',
        });
        return;
      } catch (err) {
        res.status(502).json({
          code: 'GATEWAY_UNREACHABLE',
          error: err instanceof Error ? err.message : 'Unable to reach payment gateway.',
        });
        return;
      }
    }

    res.status(501).json({
      code: 'STRIPE_CHECKOUT_NOT_WIRED',
      error:
        'Stripe server secret detected, but interactive Stripe Checkout Session client flow is not yet wired. Use Razorpay credentials or wire Stripe Checkout.',
    });
  });

  // Verify gateway payment signature server-side
  app.post('/api/payments/verify', (req: Request, res: Response) => {
    const status = resolvePaymentGatewayStatus();
    if (!status.configured || status.provider !== 'razorpay') {
      res.status(503).json({
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        error: status.reason,
      });
      return;
    }

    const body = (req.body || {}) as {
      razorpay_order_id?: unknown;
      razorpay_payment_id?: unknown;
      razorpay_signature?: unknown;
    };
    const orderId = typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const paymentId = typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const signature = typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ error: 'Missing payment verification parameters.' });
      return;
    }

    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(signature, 'utf8');
    const valid =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!valid) {
      res.status(400).json({
        verified: false,
        code: 'SIGNATURE_MISMATCH',
        error: 'Payment signature verification failed.',
      });
      return;
    }

    res.json({
      verified: true,
      provider: 'razorpay',
      paymentReference: paymentId,
      orderId,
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
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(port, '0.0.0.0', () => {
    console.log(`Shia Updates server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
