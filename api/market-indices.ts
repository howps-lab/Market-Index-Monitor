import type { IncomingMessage, ServerResponse } from 'http';
import { getMarketDashboard } from '../server/marketService';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method && req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  const requestUrl = new URL(req.url ?? '/api/market-indices', 'http://localhost');
  const forceParam = requestUrl.searchParams.get('force');
  const forceRefresh = forceParam === '1' || forceParam === 'true';

  try {
    const payload = await getMarketDashboard({ forceRefresh });
    if (forceRefresh) {
      res.setHeader('Cache-Control', 'no-store');
    } else {
      // Cache at Vercel Edge CDN for 30s to protect upstream Yahoo Finance from cloud IP rate limits
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    }
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to retrieve live market index data.';
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 502;
    res.end(JSON.stringify({ error: message }));
  }
}
