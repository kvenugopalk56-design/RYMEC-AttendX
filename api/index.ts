import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from '../backend/src/app';

const app = createApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url && req.url.startsWith('/api/index')) {
    const urlObj = new URL(req.url, 'http://localhost');
    const route = urlObj.searchParams.get('__route') || '';
    urlObj.searchParams.delete('__route');
    const qs = urlObj.searchParams.toString();
    req.url = `/api/${route}${qs ? `?${qs}` : ''}`;
  }
  return app(req as any, res as any);
}
