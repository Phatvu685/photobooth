// Vercel Serverless Function: POST /api/ai
// Uses process.env.GEMINI_API_KEY securely on server-side (never exposed to browser)
import { handleAiRequest, type AiRequestBody } from './_aiCore';

interface ReqLike {
  method?: string;
  body?: AiRequestBody;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ReqLike, res: ResLike) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  try {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const result = await handleAiRequest(req.body || {}, apiKey);
    return res.status(result.ok ? 200 : 400).json(result);
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'AI processing failed',
    });
  }
}
