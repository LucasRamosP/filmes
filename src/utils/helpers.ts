import { Movie, RatingHistoryEntry, TierGrade } from '../types';

export const GRADE_ORDER: Record<TierGrade, number> = {
  S: 4,
  A: 3,
  B: 2,
  F: 1,
};

export function normalizeGrade(grade: string): TierGrade {
  if (grade === 'S' || grade === 'A' || grade === 'B' || grade === 'F') {
    return grade;
  }
  if (grade === 'C') return 'B';
  if (grade === 'D') return 'F';
  return 'B';
}

export function getLatestRating(movie: Movie): RatingHistoryEntry | null {
  if (!movie.ratingHistory || movie.ratingHistory.length === 0) return null;
  return movie.ratingHistory[movie.ratingHistory.length - 1];
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeBR(isoTimestamp: string): string {
  try {
    const d = new Date(isoTimestamp);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoTimestamp;
  }
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getStatusLabel(status: Movie['status']): string {
  switch (status) {
    case 'assistido':
      return 'Assistido';
    case 'a_resgatar':
      return 'A resgatar';
    case 'cancelado':
      return 'Cancelado';
  }
}
