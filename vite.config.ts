import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleAiRequest, type AiRequestBody } from './api/_aiCore';

interface BridgeMessage {
  id: number;
  from: 'host' | 'phone';
  type: string;
  payload: unknown;
  ts: number;
}

function getLocalIpv4(): string {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    const list = nets[name] || [];
    for (const net of list) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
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

function readRawBody(req: IncomingMessage, maxBytes = 25 * 1024 * 1024): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (c: Buffer) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', (err) => reject(err));
  });
}

function getDefaultHotFolderPath(): string {
  try {
    if (fs.existsSync('D:\\')) {
      return 'D:\\LumiBooth_Inbox';
    }
  } catch {
    // fallback below
  }
  return path.join(os.homedir(), 'LumiBooth_Inbox');
}

function ensureDirSafe(dirPath: string): boolean {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

const IMAGE_EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function phoneBridgePlugin(): Plugin {
  const rooms = new Map<string, BridgeMessage[]>();
  const previewFrames = new Map<string, { buf: Buffer; ts: number }>();
  const sharedAlbums = new Map<
    string,
    {
      id: string;
      sessionName: string;
      templateName: string;
      createdAt: number;
      stripBuf: Buffer;
      stripMime: string;
      photos: { buf: Buffer; mime: string }[];
    }
  >();
  let nextId = 1;

  const decodeDataUrl = (dataUrl: string): { buf: Buffer; mime: string } | null => {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) return null;
    return {
      mime: match[1],
      buf: Buffer.from(match[2], 'base64'),
    };
  };

  const getTunnelOrLanBaseUrl = (req: IncomingMessage): string => {
    try {
      const tunnelPath = path.join(process.cwd(), '.tunnel-url');
      if (fs.existsSync(tunnelPath)) {
        const raw = fs.readFileSync(tunnelPath, 'utf8').trim();
        if (raw.startsWith('https://')) return raw.replace(/\/+$/, '');
      }
    } catch {
      // fallback below
    }
    const hostHeader = req.headers.host || `${getLocalIpv4()}:5173`;
    const isLocal = hostHeader.includes('localhost') || hostHeader.includes('127.0.0.1');
    if (isLocal) {
      return `http://${getLocalIpv4()}:5173`;
    }
    const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
    return `${proto}://${hostHeader}`;
  };

  // Hot Folder state (defaults to D:\LumiBooth_Inbox)
  let hotFolderPath = getDefaultHotFolderPath();
  ensureDirSafe(hotFolderPath);
  const seenFiles = new Map<string, number>();

  // Snapshot existing files at startup so old files aren't re-imported unexpectedly
  const snapshotExisting = (dir: string) => {
    seenFiles.clear();
    try {
      if (!fs.existsSync(dir)) return;
      for (const name of fs.readdirSync(dir)) {
        const ext = path.extname(name).toLowerCase();
        if (!IMAGE_EXT_MIME[ext]) continue;
        const stat = fs.statSync(path.join(dir, name));
        if (stat.isFile()) {
          seenFiles.set(name, stat.mtimeMs);
        }
      }
    } catch {
      // ignore read errors
    }
  };
  snapshotExisting(hotFolderPath);

  const getPublicTunnelUrl = (): string => {
    let publicUrl = process.env.PUBLIC_TUNNEL_URL || '';
    if (!publicUrl) {
      try {
        const tunnelFile = path.resolve(process.cwd(), '.tunnel-url');
        if (fs.existsSync(tunnelFile)) {
          publicUrl = fs.readFileSync(tunnelFile, 'utf8').trim().replace(/\/+$/, '');
        }
      } catch {
        // ignore
      }
    }
    return publicUrl;
  };

  return {
    name: 'lumibooth-phone-bridge',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const urlStr = req.url || '';
        if (!urlStr.startsWith('/api/')) {
          next();
          return;
        }

        const parsed = new URL(urlStr, 'http://localhost');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');

        if (parsed.pathname === '/api/network-info' && req.method === 'GET') {
          const ip = getLocalIpv4();
          const port = server.config.server.port || 5173;
          const publicUrl = getPublicTunnelUrl();
          res.end(JSON.stringify({ ip, port, publicUrl }));
          return;
        }

        // ---- HOT FOLDER APIs (iPhone & Android Universal Auto-Import) ----
        if (parsed.pathname === '/api/hotfolder/config' && req.method === 'GET') {
          const ip = getLocalIpv4();
          const port = server.config.server.port || 5173;
          const publicUrl = getPublicTunnelUrl();
          const exists = fs.existsSync(hotFolderPath);
          let fileCount = 0;
          if (exists) {
            try {
              fileCount = fs
                .readdirSync(hotFolderPath)
                .filter((n) => Boolean(IMAGE_EXT_MIME[path.extname(n).toLowerCase()])).length;
            } catch {
              fileCount = 0;
            }
          }
          res.end(
            JSON.stringify({
              folderPath: hotFolderPath,
              exists,
              fileCount,
              uploadUrl: publicUrl
                ? `${publicUrl}/api/hotfolder/upload`
                : `http://${ip}:${port}/api/hotfolder/upload`,
              lanUploadUrl: `http://${ip}:${port}/api/hotfolder/upload`,
            })
          );
          return;
        }

        if (parsed.pathname === '/api/hotfolder/config' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const nextPath = String(body.folderPath || '').trim();
          if (!nextPath) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Đường dẫn thư mục không hợp lệ.' }));
            return;
          }
          const created = ensureDirSafe(nextPath);
          if (!created) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Không thể tạo hoặc truy cập thư mục này.' }));
            return;
          }
          hotFolderPath = nextPath;
          snapshotExisting(hotFolderPath);
          res.end(JSON.stringify({ ok: true, folderPath: hotFolderPath }));
          return;
        }

        if (parsed.pathname === '/api/hotfolder/open' && req.method === 'POST') {
          ensureDirSafe(hotFolderPath);
          try {
            spawn('explorer.exe', [hotFolderPath], { detached: true, stdio: 'ignore' }).unref();
            res.end(JSON.stringify({ ok: true, folderPath: hotFolderPath }));
          } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({ ok: false }));
          }
          return;
        }

        if (parsed.pathname === '/api/hotfolder/poll' && req.method === 'GET') {
          ensureDirSafe(hotFolderPath);
          const newFiles: { name: string; url: string; mtimeMs: number }[] = [];
          try {
            const entries = fs.readdirSync(hotFolderPath);
            for (const name of entries) {
              const ext = path.extname(name).toLowerCase();
              if (!IMAGE_EXT_MIME[ext]) continue;
              const full = path.join(hotFolderPath, name);
              const stat = fs.statSync(full);
              if (!stat.isFile() || stat.size < 1024) continue;
              const prevMtime = seenFiles.get(name);
              if (prevMtime === undefined || stat.mtimeMs > prevMtime) {
                seenFiles.set(name, stat.mtimeMs);
                newFiles.push({
                  name,
                  url: `/api/hotfolder/file?name=${encodeURIComponent(name)}&t=${Math.floor(stat.mtimeMs)}`,
                  mtimeMs: stat.mtimeMs,
                });
              }
            }
            newFiles.sort((a, b) => a.mtimeMs - b.mtimeMs);
          } catch {
            // ignore transient lock while file is being written
          }
          res.end(JSON.stringify({ folderPath: hotFolderPath, newFiles }));
          return;
        }

        if (parsed.pathname === '/api/hotfolder/file' && req.method === 'GET') {
          const rawName = parsed.searchParams.get('name') || '';
          const safeName = path.basename(rawName);
          const ext = path.extname(safeName).toLowerCase();
          const mime = IMAGE_EXT_MIME[ext];
          const full = path.join(hotFolderPath, safeName);
          if (!mime || !fs.existsSync(full)) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Not found' }));
            return;
          }
          res.setHeader('Content-Type', mime);
          fs.createReadStream(full).pipe(res);
          return;
        }

        if (parsed.pathname === '/api/hotfolder/upload' && req.method === 'POST') {
          ensureDirSafe(hotFolderPath);
          try {
            const contentType = String(req.headers['content-type'] || '').toLowerCase();
            let savedName = '';

            if (contentType.includes('application/json')) {
              const body = await readJsonBody(req);
              const dataUrl = String(body.dataUrl || '');
              const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
              if (!match) {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Invalid image dataUrl' }));
                return;
              }
              const ext = match[1].toLowerCase() === 'png' ? '.png' : '.jpg';
              const buf = Buffer.from(match[2], 'base64');
              savedName = `phone-${Date.now()}${ext}`;
              fs.writeFileSync(path.join(hotFolderPath, savedName), buf);
            } else {
              // Raw binary image upload (works directly with iPhone Shortcuts & PhotoSync HTTP POST!)
              const rawBuf = await readRawBody(req);
              if (rawBuf.length < 512) {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Empty image payload' }));
                return;
              }
              const ext = contentType.includes('png')
                ? '.png'
                : contentType.includes('webp')
                ? '.webp'
                : '.jpg';
              savedName = `phone-${Date.now()}${ext}`;
              fs.writeFileSync(path.join(hotFolderPath, savedName), rawBuf);
            }

            res.end(JSON.stringify({ ok: true, filename: savedName, folderPath: hotFolderPath }));
          } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({ ok: false, error: 'Failed to save uploaded photo' }));
          }
          return;
        }

        if (parsed.pathname === '/api/phone-bridge/signal' && req.method === 'POST') {
          const room = parsed.searchParams.get('room') || 'default';
          const body = await readJsonBody(req);
          const from = body.from === 'phone' ? 'phone' : 'host';
          const type = String(body.type || 'ping');
          const list = rooms.get(room) || [];
          const msg: BridgeMessage = {
            id: nextId++,
            from,
            type,
            payload: body.payload ?? null,
            ts: Date.now(),
          };
          list.push(msg);
          if (list.length > 60) list.splice(0, list.length - 60);
          rooms.set(room, list);
          res.end(JSON.stringify({ ok: true, id: msg.id }));
          return;
        }

        if (parsed.pathname === '/api/phone-bridge/poll' && req.method === 'GET') {
          const room = parsed.searchParams.get('room') || 'default';
          const role = parsed.searchParams.get('role') === 'phone' ? 'phone' : 'host';
          const since = Number(parsed.searchParams.get('since') || '0');
          const list = rooms.get(room) || [];
          const messages = list.filter((m) => m.id > since && m.from !== role);
          const lastId = list.length > 0 ? list[list.length - 1].id : since;
          res.end(JSON.stringify({ messages, lastId }));
          return;
        }

        // Ultra-fast in-memory Live Preview relay (guarantees Phone Live View even over 4G/isolated Wi-Fi)
        if (parsed.pathname === '/api/phone-bridge/preview' && req.method === 'POST') {
          const room = parsed.searchParams.get('room') || 'default';
          try {
            const buf = await readRawBody(req, 2 * 1024 * 1024);
            if (buf.length > 100) {
              previewFrames.set(room, { buf, ts: Date.now() });
            }
            res.end(JSON.stringify({ ok: true }));
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false }));
          }
          return;
        }

        if (parsed.pathname === '/api/phone-bridge/preview' && req.method === 'GET') {
          const room = parsed.searchParams.get('room') || 'default';
          const frame = previewFrames.get(room);
          if (!frame || Date.now() - frame.ts > 6000) {
            res.statusCode = 204;
            res.end();
            return;
          }
          res.setHeader('Content-Type', 'image/jpeg');
          res.setHeader('X-Frame-Ts', String(frame.ts));
          res.end(frame.buf);
          return;
        }

        // QR Share Auto-Download Album endpoints
        if (parsed.pathname === '/api/share-album' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req);

            // Fast HD single-photo relay for Phone Camera -> Studio PC on local dev
            if (body.mode === 'phone-shot' && typeof body.photoDataUrl === 'string') {
              const dec = decodeDataUrl(body.photoDataUrl);
              if (!dec) {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Ảnh không hợp lệ.' }));
                return;
              }
              const shotId = `PS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
              sharedAlbums.set(shotId, {
                id: shotId,
                sessionName: 'Phone HD Shot',
                templateName: 'Phone Camera',
                createdAt: Date.now(),
                stripBuf: dec.buf,
                stripMime: dec.mime,
                photos: [],
              });
              const baseUrl = getTunnelOrLanBaseUrl(req);
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  ok: true,
                  id: shotId,
                  photoUrl: `${baseUrl}/api/share-album/${shotId}/image`,
                })
              );
              return;
            }

            const stripDataUrl = typeof body.stripDataUrl === 'string' ? body.stripDataUrl : '';
            const decodedStrip = decodeDataUrl(stripDataUrl);
            if (!decodedStrip) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Thiếu dữ liệu ảnh Photostrip.' }));
              return;
            }
            const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
            const decodedPhotos: { buf: Buffer; mime: string }[] = [];
            for (const item of rawPhotos.slice(0, 8)) {
              if (typeof item === 'string') {
                const d = decodeDataUrl(item);
                if (d) decodedPhotos.push(d);
              }
            }

            const id = `LB-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
            sharedAlbums.set(id, {
              id,
              sessionName:
                typeof body.sessionName === 'string' && body.sessionName.trim()
                  ? body.sessionName.trim()
                  : 'LumiBooth Photostrip',
              templateName:
                typeof body.templateName === 'string' ? body.templateName.trim() : 'LumiBooth Frame',
              createdAt: Date.now(),
              stripBuf: decodedStrip.buf,
              stripMime: decodedStrip.mime,
              photos: decodedPhotos,
            });

            // Keep memory bounded to 40 latest albums
            if (sharedAlbums.size > 40) {
              const oldestKey = sharedAlbums.keys().next().value;
              if (oldestKey) sharedAlbums.delete(oldestKey);
            }

            const baseUrl = getTunnelOrLanBaseUrl(req);
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: true,
                id,
                baseUrl,
                sharePageUrl: `${baseUrl}/?share=${id}`,
                directDownloadUrl: `${baseUrl}/api/share-album/${id}/download`,
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ ok: false, error: String(err) }));
          }
          return;
        }

        const shareMatch = /^\/api\/share-album\/([A-Za-z0-9_-]+)\/(meta|download|image|photo\/(\d+))$/.exec(
          parsed.pathname
        );
        if (shareMatch && req.method === 'GET') {
          const [, albumId, action, photoIdxStr] = shareMatch;
          const album = sharedAlbums.get(albumId);
          if (!album) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Album không tồn tại hoặc đã hết hạn.' }));
            return;
          }

          if (action === 'meta') {
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: true,
                id: album.id,
                sessionName: album.sessionName,
                templateName: album.templateName,
                createdAt: album.createdAt,
                photoCount: album.photos.length,
                stripUrl: `/api/share-album/${album.id}/image`,
                downloadUrl: `/api/share-album/${album.id}/download`,
                photoUrls: album.photos.map((_, idx) => `/api/share-album/${album.id}/photo/${idx}`),
              })
            );
            return;
          }

          if (action === 'download' || action === 'image') {
            const ext = album.stripMime.includes('jpeg') ? 'jpg' : 'png';
            res.setHeader('Content-Type', album.stripMime);
            res.setHeader('Cache-Control', 'no-store');
            if (action === 'download') {
              res.setHeader(
                'Content-Disposition',
                `attachment; filename="LumiBooth-${album.id}.${ext}"`
              );
            }
            res.end(album.stripBuf);
            return;
          }

          if (photoIdxStr !== undefined) {
            const idx = Number(photoIdxStr);
            const photo = album.photos[idx];
            if (!photo) {
              res.statusCode = 404;
              res.end('Not found');
              return;
            }
            const ext = photo.mime.includes('png') ? 'png' : 'jpg';
            res.setHeader('Content-Type', photo.mime);
            if (parsed.searchParams.get('download') === '1') {
              res.setHeader(
                'Content-Disposition',
                `attachment; filename="LumiBooth-${album.id}-shot-${idx + 1}.${ext}"`
              );
            }
            res.end(photo.buf);
            return;
          }
        }

        // Local dev handler for POST /api/ai (uses shared api/_aiCore.ts)
        if (parsed.pathname === '/api/ai' && req.method === 'POST') {
          try {
            const body = (await readJsonBody(req)) as AiRequestBody;
            const env = loadEnv('development', process.cwd(), '');
            const apiKey = (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
            const result = await handleAiRequest(body, apiKey);
            res.statusCode = result.ok ? 200 : 400;
            res.end(JSON.stringify(result));
          } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({ ok: false, error: 'AI error' }));
          }
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), phoneBridgePlugin()],
  server: {
    allowedHosts: true,
  },
});
