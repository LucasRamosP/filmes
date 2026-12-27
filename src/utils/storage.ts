import { INITIAL_MOVIES } from '../data/initialMovies';
import { DEFAULT_TIERS, Movie, SavedTierList, TierConfig, TierGrade } from '../types';
import { normalizeGrade } from './helpers';

const KEYS = {
  MOVIES: 'nosso_cinema_movies_v1',
  TIERS: 'nosso_cinema_tiers_v1',
  SAVED_LISTS: 'nosso_cinema_saved_tierlists_v1',
};

const VALID_GRADES: TierGrade[] = ['S', 'A', 'B', 'F'];

export function loadMovies(): Movie[] {
  try {
    const raw = localStorage.getItem(KEYS.MOVIES);
    if (!raw) return INITIAL_MOVIES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Preserve every single movie (including user-added ones) and safely normalize legacy grades
      return parsed.map((m: Movie) => ({
        ...m,
        ratingHistory: Array.isArray(m.ratingHistory)
          ? m.ratingHistory.map((entry) => ({
              ...entry,
              grade: normalizeGrade(entry.grade),
            }))
          : [],
      }));
    }
    return INITIAL_MOVIES;
  } catch {
    return INITIAL_MOVIES;
  }
}

export function saveMovies(movies: Movie[]): void {
  localStorage.setItem(KEYS.MOVIES, JSON.stringify(movies));
}

export function loadTiers(): TierConfig[] {
  try {
    const raw = localStorage.getItem(KEYS.TIERS);
    if (!raw) return DEFAULT_TIERS;
    const parsed = JSON.parse(raw) as Array<TierConfig & { grade: string }>;
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Check if it's already the 4-tier layout (S, A, B, F)
      const isAlready4Tiers =
        parsed.length === 4 &&
        VALID_GRADES.every((g, i) => parsed[i]?.grade === g);
      if (isAlready4Tiers) {
        return parsed as TierConfig[];
      }
      // Migrate from old 6-tier layout while keeping custom labels on S, A, F if edited
      const byGrade = Object.fromEntries(parsed.map((t) => [t.grade, t]));
      return DEFAULT_TIERS.map((def) => {
        if (def.grade === 'B' && byGrade['C']) {
          return { ...def, label: byGrade['C'].label, description: byGrade['C'].description };
        }
        if (byGrade[def.grade] && def.grade !== 'B') {
          return {
            ...def,
            label: byGrade[def.grade].label,
            description: byGrade[def.grade].description,
          };
        }
        return def;
      });
    }
    return DEFAULT_TIERS;
  } catch {
    return DEFAULT_TIERS;
  }
}

export function saveTiers(tiers: TierConfig[]): void {
  localStorage.setItem(KEYS.TIERS, JSON.stringify(tiers));
}

export function loadSavedTierLists(): SavedTierList[] {
  try {
    const raw = localStorage.getItem(KEYS.SAVED_LISTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((list: SavedTierList) => {
      const grouped: Record<TierGrade, string[]> = { S: [], A: [], B: [], F: [] };
      const meta: Partial<Record<TierGrade, { label: string; color: string }>> = {};
      for (const t of list.tiers ?? []) {
        const g = normalizeGrade(t.grade);
        grouped[g].push(...(t.movieIds ?? []));
        if (!meta[g]) meta[g] = { label: t.label, color: t.color };
      }
      return {
        ...list,
        tiers: DEFAULT_TIERS.map((def) => ({
          grade: def.grade,
          label: meta[def.grade]?.label ?? def.label,
          color: meta[def.grade]?.color ?? def.color,
          movieIds: Array.from(new Set(grouped[def.grade])),
        })),
      };
    });
  } catch {
    return [];
  }
}

export function saveSavedTierLists(lists: SavedTierList[]): void {
  localStorage.setItem(KEYS.SAVED_LISTS, JSON.stringify(lists));
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  movies: Movie[];
  tiers: TierConfig[];
  savedTierLists: SavedTierList[];
}

export function exportBackupJson(
  movies: Movie[],
  tiers: TierConfig[],
  savedTierLists: SavedTierList[]
): void {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    movies,
    tiers,
    savedTierLists,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nosso-cinema-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
