import type { IncomingMessage, ServerResponse } from 'node:http';
import { createClient } from '@supabase/supabase-js';

type Req = IncomingMessage & { body?: unknown; query?: Record<string, string | string[]> };
type Res = ServerResponse & {
  status?: (code: number) => Res;
  json?: (data: unknown) => void;
};

function sendJson(res: Res, code: number, data: unknown) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(JSON.stringify(data));
}

function readBody(req: Req): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function decodeDataUrl(dataUrl: string): { buf: Buffer; mime: string; ext: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const ext = mime.includes('png') ? 'png' : 'jpg';
  return { mime, ext, buf: Buffer.from(match[2], 'base64') };
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseSecret = (process.env.SUPABASE_SECRET_KEY || '').trim();
  if (!supabaseUrl || !supabaseSecret) {
    return sendJson(res, 500, {
      ok: false,
      error: 'Thiếu cấu hình SUPABASE_URL hoặc SUPABASE_SECRET_KEY trên Vercel Environment Variables.',
    });
  }

  const sb = createClient(supabaseUrl, supabaseSecret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const bucket = 'strips';

  // GET /api/share-album?id=LB-XXXXX -> returns album metadata JSON
  if (req.method === 'GET') {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const id = (parsed.searchParams.get('id') || '').trim();
    if (!id) {
      return sendJson(res, 400, { ok: false, error: 'Thiếu mã album.' });
    }
    try {
      const { data: metaBlob, error } = await sb.storage
        .from(bucket)
        .download(`shared/${id}/meta.json`);
      if (error || !metaBlob) {
        return sendJson(res, 404, { ok: false, error: 'Album không tồn tại hoặc đã hết hạn.' });
      }
      const text = await metaBlob.text();
      const meta = JSON.parse(text);
      return sendJson(res, 200, { ok: true, ...meta });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: String(err) });
    }
  }

  // POST /api/share-album -> uploads Photostrip + original photos (or single HD phone capture) to Supabase Storage
  if (req.method === 'POST') {
    try {
      const body = await readBody(req);

      // Fast HD single-photo upload for Phone Camera -> Studio PC (bypasses Realtime 250KB limit for crisp 2K/4K shots!)
      if (body.mode === 'phone-shot' && typeof body.photoDataUrl === 'string') {
        const dec = decodeDataUrl(body.photoDataUrl);
        if (!dec) {
          return sendJson(res, 400, { ok: false, error: 'Ảnh không hợp lệ.' });
        }
        const shotId = `shot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const shotPath = `phone-shots/${shotId}.${dec.ext}`;
        const { error: upErr } = await sb.storage.from(bucket).upload(shotPath, dec.buf, {
          contentType: dec.mime,
          upsert: true,
        });
        if (upErr) {
          return sendJson(res, 500, { ok: false, error: upErr.message });
        }
        const { data: pub } = sb.storage.from(bucket).getPublicUrl(shotPath);
        return sendJson(res, 200, { ok: true, id: shotId, photoUrl: pub.publicUrl });
      }

      const stripDataUrl = typeof body.stripDataUrl === 'string' ? body.stripDataUrl : '';
      const decodedStrip = decodeDataUrl(stripDataUrl);
      if (!decodedStrip) {
        return sendJson(res, 400, { ok: false, error: 'Thiếu dữ liệu ảnh Photostrip.' });
      }

      const id = `LB-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      const stripPath = `shared/${id}/strip.${decodedStrip.ext}`;

      const { error: upStripErr } = await sb.storage.from(bucket).upload(stripPath, decodedStrip.buf, {
        contentType: decodedStrip.mime,
        upsert: true,
      });
      if (upStripErr) {
        return sendJson(res, 500, { ok: false, error: `Lỗi upload ảnh: ${upStripErr.message}` });
      }

      const { data: stripPub } = sb.storage.from(bucket).getPublicUrl(stripPath);
      const stripUrl = stripPub.publicUrl;
      const downloadUrl = `${stripUrl}?download=LumiBooth-${id}.${decodedStrip.ext}`;

      // Upload optional original shots (up to 6)
      const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
      const photoUrls: string[] = [];
      for (let i = 0; i < Math.min(rawPhotos.length, 6); i++) {
        const item = rawPhotos[i];
        if (typeof item !== 'string') continue;
        const dec = decodeDataUrl(item);
        if (!dec) continue;
        const pPath = `shared/${id}/photo-${i + 1}.${dec.ext}`;
        const { error: pErr } = await sb.storage.from(bucket).upload(pPath, dec.buf, {
          contentType: dec.mime,
          upsert: true,
        });
        if (!pErr) {
          const { data: pub } = sb.storage.from(bucket).getPublicUrl(pPath);
          photoUrls.push(pub.publicUrl);
        }
      }

      const meta = {
        id,
        sessionName:
          typeof body.sessionName === 'string' && body.sessionName.trim()
            ? body.sessionName.trim()
            : 'LumiBooth Photostrip',
        templateName:
          typeof body.templateName === 'string' ? body.templateName.trim() : 'LumiBooth Frame',
        createdAt: Date.now(),
        photoCount: photoUrls.length,
        stripUrl,
        downloadUrl,
        photoUrls,
      };

      await sb.storage.from(bucket).upload(`shared/${id}/meta.json`, Buffer.from(JSON.stringify(meta)), {
        contentType: 'application/json',
        upsert: true,
      });

      const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
      const proto = (req.headers['x-forwarded-proto'] || 'https').toString();
      const origin = host ? `${proto}://${host}` : '';

      return sendJson(res, 200, {
        ok: true,
        id,
        sharePageUrl: origin ? `${origin}/?share=${id}` : downloadUrl,
        directDownloadUrl: downloadUrl,
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: String(err) });
    }
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
