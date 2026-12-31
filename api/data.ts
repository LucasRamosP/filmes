import type { VercelRequest, VercelResponse } from '@vercel/node';
import { get, put } from '@vercel/blob';

const STATE_PATHNAME = 'luane-filmes-state.json';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    try {
      const result = await get(STATE_PATHNAME, {
        access: 'private',
        useCache: false,
      });

      if (!result || result.statusCode !== 200 || !result.stream) {
        return res.status(200).json({ exists: false, data: null });
      }

      const text = await new Response(result.stream).text();
      const data = JSON.parse(text);
      return res.status(200).json({ exists: true, data });
    } catch (err) {
      console.error('GET /api/data error:', err);
      return res.status(500).json({ error: 'Falha ao ler dados da nuvem.' });
    }
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    try {
      const body =
        typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

      if (
        !body ||
        !Array.isArray(body.movies) ||
        !Array.isArray(body.tiers) ||
        !Array.isArray(body.savedTierLists)
      ) {
        return res.status(400).json({ error: 'Payload inválido.' });
      }

      const updatedAt = new Date().toISOString();
      const payload = {
        movies: body.movies,
        tiers: body.tiers,
        savedTierLists: body.savedTierLists,
        updatedAt,
      };

      await put(STATE_PATHNAME, JSON.stringify(payload), {
        access: 'private',
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: 'application/json',
      });

      return res.status(200).json({ ok: true, updatedAt });
    } catch (err) {
      console.error('PUT /api/data error:', err);
      return res.status(500).json({ error: 'Falha ao salvar dados na nuvem.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
