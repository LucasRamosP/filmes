import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Edit3,
  Filter,
  History,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_MOVIE_TYPES,
  Movie,
  TierConfig,
  TierGrade,
} from '../types';
import {
  formatDateBR,
  getLatestRating,
  getStatusLabel,
  GRADE_ORDER,
} from '../utils/helpers';
import { PosterImage } from './PosterImage';

interface CatalogViewProps {
  movies: Movie[];
  tiers: TierConfig[];
  onAddMovie: () => void;
  onEditMovie: (movie: Movie) => void;
  onDeleteMovie: (movieId: string) => void;
  onSelectMovie: (movie: Movie) => void;
}

type SortMode = 'date_desc' | 'date_asc' | 'grade_desc' | 'title_asc';

export const CatalogView: React.FC<CatalogViewProps> = ({
  movies,
  tiers,
  onAddMovie,
  onEditMovie,
  onDeleteMovie,
  onSelectMovie,
}) => {
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<string>('todos');
  const [selectedGenre, setSelectedGenre] = useState<string>('todos');
  const [selectedYear, setSelectedYear] = useState<string>('todos');
  const [selectedGrade, setSelectedGrade] = useState<string>('todos');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');

  const tierMap = useMemo(
    () => Object.fromEntries(tiers.map((t) => [t.grade, t])),
    [tiers]
  );

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(movies.map((m) => m.watchedYear)));
    return years.sort((a, b) => b - a);
  }, [movies]);

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    movies.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [movies]);

  const stats = useMemo(() => {
    const total = movies.length;
    const rated = movies.filter((m) => getLatestRating(m) !== null).length;
    const sTier = movies.filter((m) => getLatestRating(m)?.grade === 'S').length;
    const watched = movies.filter((m) => m.status === 'assistido').length;
    return { total, rated, sTier, watched };
  }, [movies]);

  const filteredMovies = useMemo(() => {
    const q = search.trim().toLowerCase();

    return movies
      .filter((movie) => {
        if (q) {
          const matchTitle = movie.title.toLowerCase().includes(q);
          const matchOrig = movie.originalTitle?.toLowerCase().includes(q);
          const matchNotes = movie.notes?.toLowerCase().includes(q);
          if (!matchTitle && !matchOrig && !matchNotes) return false;
        }
        if (selectedType !== 'todos' && movie.type !== selectedType) return false;
        if (selectedGenre !== 'todos' && !movie.genres.includes(selectedGenre)) return false;
        if (selectedYear !== 'todos' && String(movie.watchedYear) !== selectedYear) return false;
        if (selectedGrade !== 'todos') {
          const latest = getLatestRating(movie);
          if (selectedGrade === 'sem_nota') {
            if (latest !== null) return false;
          } else if (latest?.grade !== selectedGrade) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'date_desc') {
          return b.watchedDate.localeCompare(a.watchedDate);
        }
        if (sortMode === 'date_asc') {
          return a.watchedDate.localeCompare(b.watchedDate);
        }
        if (sortMode === 'title_asc') {
          return a.title.localeCompare(b.title, 'pt-BR');
        }
        if (sortMode === 'grade_desc') {
          const ga = getLatestRating(a)?.grade;
          const gb = getLatestRating(b)?.grade;
          const va = ga ? GRADE_ORDER[ga] : 0;
          const vb = gb ? GRADE_ORDER[gb] : 0;
          if (vb !== va) return vb - va;
          return b.watchedDate.localeCompare(a.watchedDate);
        }
        return 0;
      });
  }, [movies, search, selectedType, selectedGenre, selectedYear, selectedGrade, sortMode]);

  const hasActiveFilters =
    search.trim() !== '' ||
    selectedType !== 'todos' ||
    selectedGenre !== 'todos' ||
    selectedYear !== 'todos' ||
    selectedGrade !== 'todos';

  const clearFilters = () => {
    setSearch('');
    setSelectedType('todos');
    setSelectedGenre('todos');
    setSelectedYear('todos');
    setSelectedGrade('todos');
  };

  return (
    <div className="catalog-view">
      {/* Stats Row */}
      <div className="stats-strip">
        <div className="stat-card">
          <span className="stat-value">{stats.watched}</span>
          <span className="stat-label">Filmes Assistidos</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.rated}</span>
          <span className="stat-label">Com Nota Salva</span>
        </div>
        <div className="stat-card stat-card-gold">
          <span className="stat-value">{stats.sTier}</span>
          <span className="stat-label">
            Nota S ({tierMap['S']?.label ?? 'Cinema Puro'})
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{availableYears.length}</span>
          <span className="stat-label">Anos de Cinema</span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="filters-panel">
        <div className="filters-top-row">
          <div className="search-input-box">
            <Search size={17} className="search-input-icon" />
            <input
              type="text"
              className="text-input with-icon"
              placeholder="Buscar filme no catálogo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                className="clear-search-btn"
                onClick={() => setSearch('')}
                aria-label="Limpar busca"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button className="btn btn-primary" onClick={onAddMovie}>
            <Plus size={18} /> Adicionar Filme
          </button>
        </div>

        <div className="filters-controls-row">
          <div className="filter-item">
            <label className="filter-label">
              <Filter size={12} /> Tipo
            </label>
            <select
              className="select-input select-sm"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
            >
              <option value="todos">Todos os tipos</option>
              {ALL_MOVIE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-item">
            <label className="filter-label">Gênero</label>
            <select
              className="select-input select-sm"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
            >
              <option value="todos">Todos os gêneros</option>
              {availableGenres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-item">
            <label className="filter-label">Ano</label>
            <select
              className="select-input select-sm"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <option value="todos">Todos os anos</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-item">
            <label className="filter-label">Nota / Tier</label>
            <select
              className="select-input select-sm"
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
            >
              <option value="todos">Todas as notas</option>
              {tiers.map((t) => (
                <option key={t.grade} value={t.grade}>
                  {t.grade} — {t.label}
                </option>
              ))}
              <option value="sem_nota">Sem nota ainda</option>
            </select>
          </div>

          <div className="filter-item">
            <label className="filter-label">Ordenar por</label>
            <select
              className="select-input select-sm"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
            >
              <option value="date_desc">Mais recente primeiro</option>
              <option value="date_asc">Mais antigo primeiro</option>
              <option value="grade_desc">Melhor nota primeiro</option>
              <option value="title_asc">Título (A-Z)</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button className="btn btn-ghost btn-sm clear-filters-btn" onClick={clearFilters}>
              <X size={14} /> Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Results count */}
      <div className="catalog-results-header">
        <span className="results-count">
          Mostrando <strong>{filteredMovies.length}</strong> de {movies.length} filmes
        </span>
      </div>

      {/* Movie Grid */}
      {filteredMovies.length === 0 ? (
        <div className="empty-state">
          <Sparkles size={32} className="empty-state-icon" />
          <h3>Nenhum filme encontrado</h3>
          <p>Tente limpar os filtros ou adicione um novo filme ao catálogo de vocês.</p>
          {hasActiveFilters && (
            <button className="btn btn-secondary" onClick={clearFilters}>
              Limpar Filtros
            </button>
          )}
        </div>
      ) : (
        <div className="movie-grid">
          {filteredMovies.map((movie) => {
            const latest = getLatestRating(movie);
            const tierConfig = latest ? tierMap[latest.grade as TierGrade] : null;

            return (
              <article
                key={movie.id}
                className={`movie-card ${movie.status === 'cancelado' ? 'is-cancelled' : ''}`}
                onClick={() => onSelectMovie(movie)}
              >
                <div className="movie-card-poster-wrap">
                  <PosterImage src={movie.posterUrl} alt={movie.title} className="movie-card-poster" />

                  {/* Top left: status badge if not regular watched */}
                  {movie.status !== 'assistido' && (
                    <span className={`card-status-badge status-${movie.status}`}>
                      {getStatusLabel(movie.status)}
                    </span>
                  )}

                  {/* Top right: final rating badge */}
                  {latest ? (
                    <div
                      className="card-grade-badge"
                      style={{ backgroundColor: tierConfig?.color ?? '#f5b82e' }}
                      title={`Nota ${latest.grade} — ${latest.tierLabel} (${latest.tierListName})`}
                    >
                      <span className="card-grade-letter">{latest.grade}</span>
                      {movie.ratingHistory.length > 1 && (
                        <span className="card-history-dot" title={`${movie.ratingHistory.length} avaliações no histórico`}>
                          <History size={10} />
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="card-unrated-badge">Sem nota</span>
                  )}

                  {/* Hover quick actions */}
                  <div className="card-hover-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      className="card-action-btn"
                      title="Editar filme"
                      onClick={() => onEditMovie(movie)}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      className="card-action-btn card-action-danger"
                      title="Excluir filme"
                      onClick={() => {
                        if (window.confirm(`Excluir "${movie.title}" do catálogo?`)) {
                          onDeleteMovie(movie.id);
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="movie-card-body">
                  <h3 className="movie-card-title" title={movie.title}>
                    {movie.title}
                  </h3>

                  <div className="movie-card-date">
                    <span>
                      <Calendar size={12} /> {formatDateBR(movie.watchedDate)}
                    </span>
                    {movie.watchedTime && (
                      <span>
                        <Clock size={12} /> {movie.watchedTime}
                      </span>
                    )}
                  </div>

                  <div className="movie-card-tags">
                    <span className="mini-tag mini-tag-type">{movie.type}</span>
                    {movie.genres.slice(0, 2).map((g) => (
                      <span key={g} className="mini-tag">
                        {g}
                      </span>
                    ))}
                  </div>

                  {latest && (
                    <div className="movie-card-rating-caption">
                      <span
                        className="rating-dot"
                        style={{ backgroundColor: tierConfig?.color ?? '#f5b82e' }}
                      />
                      <span className="rating-caption-text">{latest.tierLabel}</span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
