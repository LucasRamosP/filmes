import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Image as ImageIcon,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_GENRES,
  ALL_MOVIE_TYPES,
  Movie,
  MovieStatus,
  MovieType,
  SearchMovieResult,
} from '../types';
import { searchMoviesOnline } from '../services/movieSearch';
import { generateId } from '../utils/helpers';
import { PosterImage } from './PosterImage';

interface MovieFormModalProps {
  movie?: Movie | null;
  onSave: (movie: Movie) => void;
  onClose: () => void;
}

export const MovieFormModal: React.FC<MovieFormModalProps> = ({
  movie,
  onSave,
  onClose,
}) => {
  const isEditing = Boolean(movie);
  const today = new Date().toISOString().slice(0, 10);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchMovieResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const [title, setTitle] = useState(movie?.title ?? '');
  const [originalTitle, setOriginalTitle] = useState(movie?.originalTitle ?? '');
  const [posterUrl, setPosterUrl] = useState(movie?.posterUrl ?? '');
  const [watchedDate, setWatchedDate] = useState(movie?.watchedDate ?? today);
  const [watchedTime, setWatchedTime] = useState(movie?.watchedTime ?? '19:00');
  const [releaseYear, setReleaseYear] = useState<string>(
    movie?.releaseYear ? String(movie.releaseYear) : ''
  );
  const [type, setType] = useState<MovieType>(movie?.type ?? 'Live-Action');
  const [genres, setGenres] = useState<string[]>(movie?.genres ?? []);
  const [status, setStatus] = useState<MovieStatus>(movie?.status ?? 'assistido');
  const [notes, setNotes] = useState(movie?.notes ?? '');

  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      setSearchError('');
      return;
    }

    if (debounceRef.current) window.clearTimeout(debounceRef.current);

    debounceRef.current = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError('');
      try {
        const results = await searchMoviesOnline(searchQuery);
        setSearchResults(results);
        setShowDropdown(true);
        if (results.length === 0) {
          setSearchError('Nenhum filme encontrado. Tente outro nome ou preencha manualmente.');
        }
      } catch {
        setSearchError('Não foi possível buscar agora. Você pode preencher manualmente.');
      } finally {
        setIsSearching(false);
      }
    }, 380);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  const handleSelectSearchResult = (item: SearchMovieResult) => {
    // If user typed a Portuguese title in search, keep originalTitle from IMDb
    // and set title to the result (user can edit to PT-BR if desired)
    if (!title.trim()) {
      setTitle(item.title);
    }
    setOriginalTitle(item.title);
    if (item.posterUrl) {
      setPosterUrl(item.posterUrl);
    }
    if (item.year) {
      setReleaseYear(String(item.year));
    }
    setShowDropdown(false);
    setSearchQuery('');
  };

  const toggleGenre = (genre: string) => {
    setGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const yearFromDate = parseInt(watchedDate.slice(0, 4), 10) || new Date().getFullYear();

    const savedMovie: Movie = {
      id: movie?.id ?? generateId('movie'),
      title: title.trim(),
      originalTitle: originalTitle.trim() || undefined,
      posterUrl: posterUrl.trim(),
      watchedDate,
      watchedTime: watchedTime.trim() || undefined,
      watchedYear: yearFromDate,
      releaseYear: releaseYear ? parseInt(releaseYear, 10) : undefined,
      type,
      genres: genres.length > 0 ? genres : ['Drama'],
      status,
      notes: notes.trim() || undefined,
      ratingHistory: movie?.ratingHistory ?? [],
    };

    onSave(savedMovie);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              {isEditing ? 'Editar Filme' : 'Adicionar Novo Filme'}
            </h2>
            <p className="modal-subtitle">
              Busque pelo nome para puxar a capa automaticamente ou preencha os dados abaixo.
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        {/* Online movie search box */}
        <div className="search-box-section">
          <label className="field-label">
            <Sparkles size={14} className="inline-icon accent-gold" /> Buscar filme e capa automaticamente
          </label>
          <div className="online-search-wrapper">
            <Search size={17} className="search-input-icon" />
            <input
              type="text"
              className="text-input with-icon"
              placeholder="Digite o nome do filme (ex: Interestelar, Divertida Mente, Shrek...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {isSearching && <Loader2 size={17} className="search-spinner spin" />}
          </div>

          {searchError && <p className="search-feedback">{searchError}</p>}

          {showDropdown && searchResults.length > 0 && (
            <div className="search-dropdown">
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="search-result-item"
                  onClick={() => handleSelectSearchResult(item)}
                >
                  <div className="search-result-poster">
                    <PosterImage src={item.posterUrl} alt={item.title} />
                  </div>
                  <div className="search-result-info">
                    <span className="search-result-title">{item.title}</span>
                    <span className="search-result-meta">
                      {item.year ? `${item.year} • ` : ''}
                      {item.cast ? item.cast : item.source}
                    </span>
                  </div>
                  <span className="search-result-pick">Selecionar</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="movie-form">
          <div className="form-grid-with-poster">
            {/* Poster preview */}
            <div className="form-poster-col">
              <div className="form-poster-preview">
                <PosterImage src={posterUrl} alt={title || 'Capa do filme'} />
              </div>
              <label className="field-label small-label">
                <ImageIcon size={13} className="inline-icon" /> URL da Capa
              </label>
              <input
                type="url"
                className="text-input input-sm"
                placeholder="https://..."
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
              />
            </div>

            {/* Form fields */}
            <div className="form-fields-col">
              <div className="form-row">
                <div className="field-group flex-2">
                  <label className="field-label">Título do Filme *</label>
                  <input
                    type="text"
                    required
                    className="text-input"
                    placeholder="Ex: Ainda Estou Aqui"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="field-group flex-1">
                  <label className="field-label">Ano Lançamento</label>
                  <input
                    type="number"
                    min="1900"
                    max="2035"
                    className="text-input"
                    placeholder="2025"
                    value={releaseYear}
                    onChange={(e) => setReleaseYear(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="field-group">
                  <label className="field-label">
                    <Calendar size={13} className="inline-icon" /> Data que assistimos *
                  </label>
                  <input
                    type="date"
                    required
                    className="text-input"
                    value={watchedDate}
                    onChange={(e) => setWatchedDate(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">
                    <Clock size={13} className="inline-icon" /> Horário
                  </label>
                  <input
                    type="time"
                    className="text-input"
                    value={watchedTime}
                    onChange={(e) => setWatchedTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="field-group">
                  <label className="field-label">Tipo de Filme</label>
                  <select
                    className="select-input"
                    value={type}
                    onChange={(e) => setType(e.target.value as MovieType)}
                  >
                    {ALL_MOVIE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label">Status</label>
                  <select
                    className="select-input"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MovieStatus)}
                  >
                    <option value="assistido">Assistido</option>
                    <option value="a_resgatar">A resgatar (ingresso futuro)</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">Gêneros</label>
                <div className="genre-chips-picker">
                  {ALL_GENRES.map((g) => {
                    const active = genres.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        className={`chip-toggle ${active ? 'active' : ''}`}
                        onClick={() => toggleGenre(g)}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">Observações / Comentário do casal</label>
                <input
                  type="text"
                  className="text-input"
                  placeholder="Ex: Choramos no final, sessão IMAX, pipoca doce..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {isEditing ? 'Salvar Alterações' : 'Adicionar ao Catálogo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
