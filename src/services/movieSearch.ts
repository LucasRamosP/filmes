import { SearchMovieResult } from '../types';

interface ImdbSuggestionItem {
  id: string;
  l: string;
  q?: string;
  qid?: string;
  s?: string;
  y?: number;
  i?: {
    imageUrl: string;
    width: number;
    height: number;
  };
}

interface ImdbSuggestionResponse {
  d?: ImdbSuggestionItem[];
}

function optimizeAmazonPoster(url: string): string {
  if (!url) return '';
  if (url.includes('._V1_.jpg')) {
    return url.replace('._V1_.jpg', '._V1_UX500_.jpg');
  }
  return url;
}

async function fetchImdbJson(encodedQuery: string): Promise<ImdbSuggestionResponse> {
  const path = `/suggestion/x/${encodedQuery}.json`;

  // 1. Try Vite dev proxy first (no CORS issues in dev)
  try {
    const res = await fetch(`/api/imdb${path}`);
    if (res.ok) {
      const text = await res.text();
      if (text.trim().startsWith('{')) {
        return JSON.parse(text) as ImdbSuggestionResponse;
      }
    }
  } catch {
    // fallback below
  }

  // 2. Try direct IMDb suggestion endpoint (works on localhost)
  const directUrl = `https://v3.sg.media-imdb.com${path}`;
  try {
    const res = await fetch(directUrl);
    if (res.ok) {
      return (await res.json()) as ImdbSuggestionResponse;
    }
  } catch {
    // fallback below
  }

  // 3. Fallback CORS proxy for static hosting (GitHub Pages, Netlify, etc.)
  const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(directUrl)}`;
  const res = await fetch(proxyUrl);
  if (!res.ok) {
    throw new Error('Falha ao buscar filmes');
  }
  return (await res.json()) as ImdbSuggestionResponse;
}

export async function searchMoviesOnline(query: string): Promise<SearchMovieResult[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return [];

  const encoded = encodeURIComponent(cleaned.toLowerCase());
  const results: SearchMovieResult[] = [];

  try {
    const data = await fetchImdbJson(encoded);
    const items = data.d ?? [];

    for (const item of items) {
      // Filter to movies / TV movies / shorts with a title
      const isVideoTitle =
        item.id?.startsWith('tt') &&
        (!item.qid || ['movie', 'tvMovie', 'short', 'video', 'tvSpecial', 'tvSeries', 'tvMiniSeries'].includes(item.qid));

      if (!isVideoTitle) continue;

      results.push({
        id: item.id,
        title: item.l,
        year: item.y,
        posterUrl: item.i?.imageUrl ? optimizeAmazonPoster(item.i.imageUrl) : '',
        cast: item.s,
        source: 'IMDb',
      });
    }
  } catch (err) {
    console.warn('IMDb search failed, trying Wikipedia fallback:', err);
  }

  // If IMDb returned nothing, fallback to Portuguese Wikipedia search with thumbnails
  if (results.length === 0) {
    try {
      const wikiUrl = `https://pt.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        `${cleaned} filme`
      )}&gsrlimit=6&prop=pageimages&piprop=thumbnail&pithumbsize=400&format=json&origin=*`;
      const res = await fetch(wikiUrl);
      if (res.ok) {
        const json = await res.json();
        const pages = Object.values(json?.query?.pages ?? {}) as Array<{
          pageid: number;
          title: string;
          thumbnail?: { source: string };
        }>;
        for (const page of pages) {
          results.push({
            id: `wiki-${page.pageid}`,
            title: page.title.replace(/\s*\(filme.*?\)$/i, ''),
            posterUrl: page.thumbnail?.source ?? '',
            source: 'Wikipedia',
          });
        }
      }
    } catch (e) {
      console.warn('Wikipedia fallback failed:', e);
    }
  }

  return results.slice(0, 8);
}
