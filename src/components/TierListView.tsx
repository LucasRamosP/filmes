import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit2,
  FolderOpen,
  History,
  Layers,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_MOVIE_TYPES,
  DEFAULT_TIERS,
  Movie,
  SavedTierList,
  TierConfig,
  TierGrade,
  TierListScope,
} from '../types';
import {
  formatDateBR,
  formatDateTimeBR,
  generateId,
  getLatestRating,
} from '../utils/helpers';
import { PosterImage } from './PosterImage';

interface TierListViewProps {
  movies: Movie[];
  tiers: TierConfig[];
  savedTierLists: SavedTierList[];
  onUpdateTiers: (tiers: TierConfig[]) => void;
  onSaveTierList: (
    tierList: SavedTierList,
    assignments: Record<string, { grade: TierGrade; label: string }>
  ) => void;
  onDeleteSavedTierList: (id: string) => void;
}

type BoardState = Record<TierGrade, string[]>;

const EMPTY_BOARD: BoardState = {
  S: [],
  A: [],
  B: [],
  F: [],
};

const COLOR_PRESETS = [
  '#f5b82e',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#a855f7',
];

export const TierListView: React.FC<TierListViewProps> = ({
  movies,
  tiers,
  savedTierLists,
  onUpdateTiers,
  onSaveTierList,
  onDeleteSavedTierList,
}) => {
  const [scope, setScope] = useState<TierListScope>('geral');
  const [scopeValue, setScopeValue] = useState<string>('');
  const [includeNonWatched, setIncludeNonWatched] = useState(false);
  const [tierListName, setTierListName] = useState('Tier List Geral');
  const [customNameTouched, setCustomNameTouched] = useState(false);

  const [board, setBoard] = useState<BoardState>(EMPTY_BOARD);
  const [draggedMovieId, setDraggedMovieId] = useState<string | null>(null);
  const [dragOverZone, setDragOverZone] = useState<TierGrade | 'pool' | null>(null);
  const [selectedPosterId, setSelectedPosterId] = useState<string | null>(null);

  const [editingGrade, setEditingGrade] = useState<TierGrade | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editColor, setEditColor] = useState('');

  const [showSavedDrawer, setShowSavedDrawer] = useState(false);

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(movies.map((m) => m.watchedYear)));
    return years.sort((a, b) => b - a);
  }, [movies]);

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    movies.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [movies]);

  // Set default scopeValue when scope changes
  useEffect(() => {
    if (scope === 'geral') {
      setScopeValue('');
      if (!customNameTouched) setTierListName('Tier List Geral');
    } else if (scope === 'ano') {
      const defYear = availableYears[0] ? String(availableYears[0]) : '2026';
      setScopeValue(defYear);
      if (!customNameTouched) setTierListName(`Melhores de ${defYear}`);
    } else if (scope === 'genero') {
      const defGenre = availableGenres[0] ?? 'Animação';
      setScopeValue(defGenre);
      if (!customNameTouched) setTierListName(`Tier List — ${defGenre}`);
    } else if (scope === 'tipo') {
      const defType = ALL_MOVIE_TYPES[0];
      setScopeValue(defType);
      if (!customNameTouched) setTierListName(`Tier List — ${defType}`);
    }
    setBoard(EMPTY_BOARD);
    setSelectedPosterId(null);
  }, [scope]);

  // Update auto name when scopeValue changes
  useEffect(() => {
    if (customNameTouched) return;
    if (scope === 'ano' && scopeValue) {
      setTierListName(`Melhores de ${scopeValue}`);
    } else if (scope === 'genero' && scopeValue) {
      setTierListName(`Tier List — ${scopeValue}`);
    } else if (scope === 'tipo' && scopeValue) {
      setTierListName(`Tier List — ${scopeValue}`);
    }
  }, [scope, scopeValue, customNameTouched]);

  // Movies eligible for the current scope
  const scopedMovies = useMemo(() => {
    return movies.filter((m) => {
      if (!includeNonWatched && m.status !== 'assistido') return false;
      if (scope === 'ano' && scopeValue) {
        return String(m.watchedYear) === scopeValue;
      }
      if (scope === 'genero' && scopeValue) {
        return m.genres.includes(scopeValue);
      }
      if (scope === 'tipo' && scopeValue) {
        return m.type === scopeValue;
      }
      return true;
    });
  }, [movies, scope, scopeValue, includeNonWatched]);

  const movieMap = useMemo(
    () => Object.fromEntries(movies.map((m) => [m.id, m])),
    [movies]
  );

  // Filter out IDs from board that are no longer in scopedMovies
  const scopedIdSet = useMemo(
    () => new Set(scopedMovies.map((m) => m.id)),
    [scopedMovies]
  );

  const placedIds = useMemo(() => {
    const s = new Set<string>();
    (Object.keys(board) as TierGrade[]).forEach((g) => {
      board[g].forEach((id) => {
        if (scopedIdSet.has(id)) s.add(id);
      });
    });
    return s;
  }, [board, scopedIdSet]);

  const unrankedMovies = useMemo(
    () => scopedMovies.filter((m) => !placedIds.has(m.id)),
    [scopedMovies, placedIds]
  );

  const rankedCount = placedIds.size;

  const moveMovieTo = (movieId: string, target: TierGrade | 'pool') => {
    setBoard((prev) => {
      const next: BoardState = {
        S: prev.S.filter((id) => id !== movieId),
        A: prev.A.filter((id) => id !== movieId),
        B: prev.B.filter((id) => id !== movieId),
        F: prev.F.filter((id) => id !== movieId),
      };
      if (target !== 'pool') {
        next[target] = [...next[target], movieId];
      }
      return next;
    });
  };

  const handleLoadCurrentGrades = () => {
    const next: BoardState = { S: [], A: [], B: [], F: [] };
    for (const m of scopedMovies) {
      const latest = getLatestRating(m);
      if (latest && next[latest.grade]) {
        next[latest.grade].push(m.id);
      }
    }
    setBoard(next);
  };

  const handleClearBoard = () => {
    setBoard(EMPTY_BOARD);
    setSelectedPosterId(null);
  };

  const handleStartEditTier = (tier: TierConfig) => {
    setEditingGrade(tier.grade);
    setEditLabel(tier.label);
    setEditDesc(tier.description);
    setEditColor(tier.color);
  };

  const handleSaveTierEdit = () => {
    if (!editingGrade) return;
    const updated = tiers.map((t) =>
      t.grade === editingGrade
        ? {
            ...t,
            label: editLabel.trim() || t.label,
            description: editDesc.trim(),
            color: editColor || t.color,
          }
        : t
    );
    onUpdateTiers(updated);
    setEditingGrade(null);
  };

  const handleResetTierNames = () => {
    if (window.confirm('Restaurar os nomes e cores padrão das categorias S, A, B e F?')) {
      onUpdateTiers(DEFAULT_TIERS);
    }
  };

  const handleSaveClick = () => {
    if (rankedCount === 0) {
      alert('Arraste ou clique em pelo menos um filme para dar uma nota antes de salvar!');
      return;
    }

    const tierListId = generateId('tl');
    const savedAt = new Date().toISOString();
    const assignments: Record<string, { grade: TierGrade; label: string }> = {};

    const tiersSnapshot = tiers.map((t) => {
      const validIds = board[t.grade].filter((id) => scopedIdSet.has(id));
      validIds.forEach((movieId) => {
        assignments[movieId] = { grade: t.grade, label: t.label };
      });
      return {
        grade: t.grade,
        label: t.label,
        color: t.color,
        movieIds: validIds,
      };
    });

    const newSavedTierList: SavedTierList = {
      id: tierListId,
      name: tierListName.trim() || 'Tier List sem título',
      scope,
      scopeValue: scopeValue || undefined,
      savedAt,
      tiers: tiersSnapshot,
    };

    onSaveTierList(newSavedTierList, assignments);
  };

  const handleLoadSavedList = (saved: SavedTierList) => {
    setScope(saved.scope);
    if (saved.scopeValue) {
      setTimeout(() => setScopeValue(saved.scopeValue ?? ''), 0);
    }
    setCustomNameTouched(true);
    setTierListName(saved.name);

    const next: BoardState = { S: [], A: [], B: [], F: [] };
    saved.tiers.forEach((t) => {
      if (next[t.grade]) {
        next[t.grade] = [...t.movieIds];
      }
    });
    setTimeout(() => setBoard(next), 20);
    setShowSavedDrawer(false);
  };

  const renderPosterTile = (movie: Movie, currentGrade: TierGrade | 'pool') => {
    const isSelected = selectedPosterId === movie.id;
    const latest = getLatestRating(movie);

    return (
      <div
        key={movie.id}
        className={`tier-poster-tile ${isSelected ? 'is-selected' : ''} ${
          draggedMovieId === movie.id ? 'is-dragging' : ''
        }`}
        draggable
        onDragStart={(e) => {
          setDraggedMovieId(movie.id);
          e.dataTransfer.setData('text/plain', movie.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggedMovieId(null);
          setDragOverZone(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedPosterId((prev) => (prev === movie.id ? null : movie.id));
        }}
        title={`${movie.title} (${formatDateBR(movie.watchedDate)})${
          latest ? ` • Nota atual: ${latest.grade}` : ''
        }`}
      >
        <PosterImage src={movie.posterUrl} alt={movie.title} className="tier-poster-img" />
        <div className="tier-poster-overlay">
          <span className="tier-poster-name">{movie.title}</span>
        </div>

        {currentGrade === 'pool' && latest && (
          <span className="pool-current-grade" title={`Última nota salva: ${latest.grade}`}>
            {latest.grade}
          </span>
        )}

        {/* Quick grade picker popover on click (great for mobile & fast desktop ranking) */}
        {isSelected && (
          <div
            className="quick-assign-popover"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="quick-assign-title">{movie.title}</div>
            <div className="quick-assign-buttons">
              {tiers.map((t) => (
                <button
                  key={t.grade}
                  type="button"
                  className={`quick-grade-btn ${currentGrade === t.grade ? 'active' : ''}`}
                  style={{ '--tier-color': t.color } as React.CSSProperties}
                  onClick={() => {
                    moveMovieTo(movie.id, t.grade);
                    setSelectedPosterId(null);
                  }}
                >
                  {t.grade}
                </button>
              ))}
              {currentGrade !== 'pool' && (
                <button
                  type="button"
                  className="quick-grade-btn quick-grade-remove"
                  title="Voltar para sem nota"
                  onClick={() => {
                    moveMovieTo(movie.id, 'pool');
                    setSelectedPosterId(null);
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="tierlist-view" onClick={() => setSelectedPosterId(null)}>
      {/* Configuration Header */}
      <div className="tierlist-controls-card">
        <div className="tierlist-controls-top">
          <div className="scope-selector">
            <span className="control-kicker">Modo da Tier List</span>
            <div className="segmented-control">
              {(
                [
                  { id: 'geral', label: 'Geral' },
                  { id: 'ano', label: 'Por Ano' },
                  { id: 'genero', label: 'Por Gênero / Tema' },
                  { id: 'tipo', label: 'Por Tipo' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`segment-btn ${scope === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setCustomNameTouched(false);
                    setScope(item.id);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {scope !== 'geral' && (
            <div className="scope-value-picker">
              <span className="control-kicker">
                {scope === 'ano'
                  ? 'Escolha o Ano'
                  : scope === 'genero'
                  ? 'Escolha o Gênero / Tema'
                  : 'Escolha o Tipo'}
              </span>
              <select
                className="select-input select-sm"
                value={scopeValue}
                onChange={(e) => {
                  setScopeValue(e.target.value);
                  setBoard(EMPTY_BOARD);
                }}
              >
                {scope === 'ano' &&
                  availableYears.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                {scope === 'genero' &&
                  availableGenres.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                {scope === 'tipo' &&
                  ALL_MOVIE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="tierlist-name-input-wrap">
            <span className="control-kicker">Nome desta Tier List</span>
            <input
              type="text"
              className="text-input input-sm"
              value={tierListName}
              onChange={(e) => {
                setCustomNameTouched(true);
                setTierListName(e.target.value);
              }}
              placeholder="Ex: Melhores de 2025"
            />
          </div>
        </div>

        <div className="tierlist-controls-bottom">
          <div className="controls-left-actions">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={includeNonWatched}
                onChange={(e) => setIncludeNonWatched(e.target.checked)}
              />
              <span>Incluir "a resgatar" e "cancelados"</span>
            </label>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleLoadCurrentGrades}
              title="Posiciona os filmes nas notas finais atuais do catálogo"
            >
              <Sparkles size={14} /> Carregar notas atuais
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleClearBoard}
              disabled={rankedCount === 0}
            >
              <RotateCcw size={14} /> Limpar quadro
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleResetTierNames}
              title="Restaurar os nomes padrão das faixas"
            >
              <Layers size={14} /> Padrão das faixas
            </button>
          </div>

          <div className="controls-right-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowSavedDrawer((v) => !v)}
            >
              <History size={15} /> Salvas ({savedTierLists.length})
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveClick}
            >
              <Save size={16} /> Salvar Tier List ({rankedCount})
            </button>
          </div>
        </div>
      </div>

      {/* Saved Tier Lists Drawer */}
      {showSavedDrawer && (
        <div className="saved-lists-panel">
          <div className="saved-lists-header">
            <h3>
              <FolderOpen size={17} /> Tier Lists Salvas Anteriormente
            </h3>
            <button className="icon-btn" onClick={() => setShowSavedDrawer(false)}>
              <X size={16} />
            </button>
          </div>
          {savedTierLists.length === 0 ? (
            <p className="saved-lists-empty">
              Vocês ainda não salvaram nenhuma tier list. Monte uma abaixo e clique em "Salvar Tier List"!
            </p>
          ) : (
            <div className="saved-lists-grid">
              {savedTierLists.map((saved) => {
                const count = saved.tiers.reduce((acc, t) => acc + t.movieIds.length, 0);
                return (
                  <div key={saved.id} className="saved-list-card">
                    <div className="saved-list-card-info">
                      <strong>{saved.name}</strong>
                      <span>
                        {count} filmes • {formatDateTimeBR(saved.savedAt)}
                      </span>
                    </div>
                    <div className="saved-list-card-actions">
                      <button
                        className="btn btn-secondary btn-xs"
                        onClick={() => handleLoadSavedList(saved)}
                      >
                        Carregar
                      </button>
                      <button
                        className="icon-btn danger-hover"
                        title="Excluir registro da tier list"
                        onClick={() => {
                          if (window.confirm(`Excluir o registro "${saved.name}"? (As notas já salvas nos filmes continuam no histórico.)`)) {
                            onDeleteSavedTierList(saved.id);
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tier List Board */}
      <div className="tier-board">
        {tiers.map((tier) => {
          const movieIdsInTier = board[tier.grade].filter((id) => scopedIdSet.has(id));
          const isEditingThis = editingGrade === tier.grade;

          return (
            <div
              key={tier.grade}
              className={`tier-row ${dragOverZone === tier.grade ? 'is-drag-over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setDragOverZone(tier.grade);
              }}
              onDragLeave={() => setDragOverZone((prev) => (prev === tier.grade ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || draggedMovieId;
                if (id) moveMovieTo(id, tier.grade);
                setDragOverZone(null);
                setDraggedMovieId(null);
              }}
            >
              {/* Tier Label Column */}
              <div
                className="tier-label-col"
                style={{ '--tier-color': tier.color } as React.CSSProperties}
              >
                {isEditingThis ? (
                  <div className="tier-edit-form" onClick={(e) => e.stopPropagation()}>
                    <div className="tier-edit-top">
                      <span className="tier-grade-letter-sm">{tier.grade}</span>
                      <input
                        type="text"
                        className="tier-edit-input"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        placeholder="Nome da categoria"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveTierEdit();
                          if (e.key === 'Escape') setEditingGrade(null);
                        }}
                      />
                    </div>
                    <input
                      type="text"
                      className="tier-edit-input tier-edit-desc"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Descrição curta..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTierEdit();
                      }}
                    />
                    <div className="tier-color-swatches">
                      {COLOR_PRESETS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`color-swatch ${editColor === c ? 'active' : ''}`}
                          style={{ backgroundColor: c }}
                          onClick={() => setEditColor(c)}
                        />
                      ))}
                    </div>
                    <div className="tier-edit-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={handleSaveTierEdit}
                      >
                        <Check size={13} /> Ok
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => setEditingGrade(null)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="tier-grade-badge">{tier.grade}</div>
                    <div className="tier-label-text">
                      <span className="tier-custom-name">{tier.label}</span>
                      {tier.description && (
                        <span className="tier-custom-desc">{tier.description}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="tier-edit-trigger"
                      title="Editar nome e cor desta categoria"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartEditTier(tier);
                      }}
                    >
                      <Edit2 size={13} />
                    </button>
                  </>
                )}
              </div>

              {/* Tier Drop Zone */}
              <div className="tier-dropzone">
                {movieIdsInTier.length === 0 ? (
                  <span className="tier-dropzone-hint">
                    Arraste filmes aqui ou clique em um pôster abaixo
                  </span>
                ) : (
                  movieIdsInTier.map((id) => {
                    const m = movieMap[id];
                    return m ? renderPosterTile(m, tier.grade) : null;
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unranked Movie Pool */}
      <div
        className={`tier-pool-section ${dragOverZone === 'pool' ? 'is-drag-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverZone('pool');
        }}
        onDragLeave={() => setDragOverZone((prev) => (prev === 'pool' ? null : prev))}
        onDrop={(e) => {
          e.preventDefault();
          const id = e.dataTransfer.getData('text/plain') || draggedMovieId;
          if (id) moveMovieTo(id, 'pool');
          setDragOverZone(null);
          setDraggedMovieId(null);
        }}
      >
        <div className="tier-pool-header">
          <div>
            <h3>Filmes para Rankear ({unrankedMovies.length})</h3>
            <p>
              Arraste os pôsteres para as faixas acima ou <strong>clique em qualquer capa</strong> para escolher a nota rapidamente.
            </p>
          </div>
        </div>

        {unrankedMovies.length === 0 ? (
          <div className="tier-pool-done">
            <Sparkles size={20} />
            <span>
              {scopedMovies.length === 0
                ? 'Nenhum filme encontrado para este filtro.'
                : 'Todos os filmes deste filtro já estão rankeados! Clique em "Salvar Tier List" para gravar as notas no catálogo.'}
            </span>
          </div>
        ) : (
          <div className="tier-pool-grid">
            {unrankedMovies.map((movie) => renderPosterTile(movie, 'pool'))}
          </div>
        )}
      </div>
    </div>
  );
};
