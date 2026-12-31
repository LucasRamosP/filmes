import { Movie, SavedTierList, TierConfig } from '../types';

export interface CloudAppState {
  movies: Movie[];
  tiers: TierConfig[];
  savedTierLists: SavedTierList[];
  updatedAt: string;
}

export interface FetchCloudResult {
  available: boolean;
  exists: boolean;
  data: CloudAppState | null;
}

export async function fetchCloudState(): Promise<FetchCloudResult> {
  try {
    const res = await fetch('/api/data', {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { available: false, exists: false, data: null };
    }
    const json = (await res.json()) as {
      exists?: boolean;
      data?: CloudAppState | null;
    };
    return {
      available: true,
      exists: Boolean(json.exists && json.data),
      data: json.data ?? null,
    };
  } catch {
    return { available: false, exists: false, data: null };
  }
}

export async function saveCloudState(
  movies: Movie[],
  tiers: TierConfig[],
  savedTierLists: SavedTierList[]
): Promise<{ ok: boolean; updatedAt?: string }> {
  try {
    const res = await fetch('/api/data', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        movies,
        tiers,
        savedTierLists,
      }),
    });
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as { ok?: boolean; updatedAt?: string };
    return { ok: Boolean(json.ok), updatedAt: json.updatedAt };
  } catch {
    return { ok: false };
  }
}
