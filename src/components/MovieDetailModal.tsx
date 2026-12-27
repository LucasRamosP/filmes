import React from 'react';
import {
  Calendar,
  Clock,
  Edit3,
  History,
  Tag,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { Movie, TierConfig } from '../types';
import {
  formatDateBR,
  formatDateTimeBR,
  getLatestRating,
  getStatusLabel,
} from '../utils/helpers';
import { PosterImage } from './PosterImage';

interface MovieDetailModalProps {
  movie: Movie;
  tiers: TierConfig[];
  onEdit: (movie: Movie) => void;
  onDelete: (movieId: string) => void;
  onClose: () => void;
}

export const MovieDetailModal: React.FC<MovieDetailModalProps> = ({
  movie,
  tiers,
  onEdit,
  onDelete,
  onClose,
}) => {
  const latest = getLatestRating(movie);
  const tierColorMap = Object.fromEntries(tiers.map((t) => [t.grade, t.color]));
  const historyReversed = [...movie.ratingHistory].reverse();

  const handleDelete = () => {
    if (window.confirm(`Tem certeza que deseja excluir "${movie.title}" do catálogo?`)) {
      onDelete(movie.id);
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-md" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn modal-close-floating" onClick={onClose} aria-label="Fechar">
          <X size={20} />
        </button>

        <div className="detail-hero">
          <div className="detail-poster">
            <PosterImage src={movie.posterUrl} alt={movie.title} />
          </div>
          <div className="detail-info">
            <div className="detail-badges">
              <span className="pill pill-type">{movie.type}</span>
              {movie.status !== 'assistido' && (
                <span className={`pill pill-status-${movie.status}`}>
                  {getStatusLabel(movie.status)}
                </span>
              )}
            </div>

            <h2 className="detail-title">{movie.title}</h2>
            {movie.originalTitle && movie.originalTitle !== movie.title && (
              <p className="detail-original-title">{movie.originalTitle}</p>
            )}

            <div className="detail-meta-list">
              <div className="detail-meta-item">
                <Calendar size={15} />
                <span>Assistido em {formatDateBR(movie.watchedDate)}</span>
              </div>
              {movie.watchedTime && (
                <div className="detail-meta-item">
                  <Clock size={15} />
                  <span>Sessão das {movie.watchedTime}</span>
                </div>
              )}
              <div className="detail-meta-item">
                <Tag size={15} />
                <span>{movie.genres.join(' • ')}</span>
              </div>
            </div>

            {movie.notes && (
              <div className="detail-notes">
                <span>"{movie.notes}"</span>
              </div>
            )}

            {/* Final Rating Highlight */}
            <div className="detail-final-rating">
              {latest ? (
                <div className="final-rating-box">
                  <div
                    className="grade-badge-lg"
                    style={{ backgroundColor: tierColorMap[latest.grade] ?? '#f5b82e' }}
                  >
                    {latest.grade}
                  </div>
                  <div>
                    <span className="final-rating-kicker">Nota Final Atual</span>
                    <strong className="final-rating-label">{latest.tierLabel}</strong>
                    <span className="final-rating-source">
                      da tier list "{latest.tierListName}"
                    </span>
                  </div>
                </div>
              ) : (
                <div className="final-rating-empty">
                  <Trophy size={18} />
                  <span>Ainda sem nota — avalie na aba Tier List!</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Rating History Timeline */}
        <div className="detail-history-section">
          <h3 className="section-mini-title">
            <History size={16} /> Histórico de Notas ({movie.ratingHistory.length})
          </h3>

          {historyReversed.length === 0 ? (
            <p className="empty-history-text">
              Este filme ainda não foi salvo em nenhuma tier list.
            </p>
          ) : (
            <div className="history-timeline">
              {historyReversed.map((entry, idx) => (
                <div key={entry.id} className={`history-row ${idx === 0 ? 'is-latest' : ''}`}>
                  <span
                    className="grade-pill-sm"
                    style={{ backgroundColor: tierColorMap[entry.grade] ?? '#f5b82e' }}
                  >
                    {entry.grade}
                  </span>
                  <div className="history-row-body">
                    <div className="history-row-top">
                      <strong>{entry.tierLabel}</strong>
                      {idx === 0 && <span className="latest-tag">Nota Final</span>}
                    </div>
                    <span className="history-row-sub">
                      {entry.tierListName} • {formatDateTimeBR(entry.savedAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modal-footer modal-footer-between">
          <button className="btn btn-danger-ghost" onClick={handleDelete}>
            <Trash2 size={16} /> Excluir Filme
          </button>
          <div className="modal-footer-right">
            <button
              className="btn btn-secondary"
              onClick={() => {
                onClose();
                onEdit(movie);
              }}
            >
              <Edit3 size={16} /> Editar
            </button>
            <button className="btn btn-primary" onClick={onClose}>
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
