export type TierGrade = 'S' | 'A' | 'B' | 'F';

export interface TierConfig {
  grade: TierGrade;
  label: string;
  description: string;
  color: string;
}

export type MovieType =
  | 'Live-Action'
  | 'Animação'
  | 'Nacional'
  | 'Musical'
  | 'Documentário'
  | 'Outro';

export type MovieStatus = 'assistido' | 'a_resgatar' | 'cancelado';

export type TierListScope = 'geral' | 'ano' | 'genero' | 'tipo';

export interface RatingHistoryEntry {
  id: string;
  grade: TierGrade;
  tierLabel: string;
  tierListId: string;
  tierListName: string;
  scope: TierListScope;
  savedAt: string; // ISO string
}

export interface Movie {
  id: string;
  title: string;
  originalTitle?: string;
  posterUrl: string;
  watchedDate: string; // YYYY-MM-DD
  watchedTime?: string; // HH:MM
  watchedYear: number;
  releaseYear?: number;
  type: MovieType;
  genres: string[];
  status: MovieStatus;
  notes?: string;
  ratingHistory: RatingHistoryEntry[];
}

export interface SavedTierList {
  id: string;
  name: string;
  scope: TierListScope;
  scopeValue?: string;
  savedAt: string;
  tiers: {
    grade: TierGrade;
    label: string;
    color: string;
    movieIds: string[];
  }[];
}

export interface SearchMovieResult {
  id: string;
  title: string;
  year?: number;
  posterUrl: string;
  cast?: string;
  source: 'IMDb' | 'Wikipedia';
}

export const ALL_GENRES = [
  'Ação',
  'Aventura',
  'Animação',
  'Comédia',
  'Crime',
  'Drama',
  'Família',
  'Fantasia',
  'Ficção Científica',
  'Heróis',
  'Musical',
  'Romance',
  'Suspense',
  'Terror',
] as const;

export const ALL_MOVIE_TYPES: MovieType[] = [
  'Live-Action',
  'Animação',
  'Nacional',
  'Musical',
  'Documentário',
  'Outro',
];

export const DEFAULT_TIERS: TierConfig[] = [
  {
    grade: 'S',
    label: 'Cinema Puro',
    description: 'Obra-prima absoluta, inesquecível',
    color: '#f5b82e',
  },
  {
    grade: 'A',
    label: 'Filmaço',
    description: 'Excelente, valeu demais a pipoca',
    color: '#f97316',
  },
  {
    grade: 'B',
    label: 'Passa Tempo',
    description: 'Ok, legalzinho mas nada demais',
    color: '#10b981',
  },
  {
    grade: 'F',
    label: 'Devolve o Ingresso',
    description: 'Ruim mesmo, pior escolha da noite',
    color: '#ef4444',
  },
];
