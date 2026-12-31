import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

  const ghostRef = useRef<HTMLDivElement | null>(null);
  const dragOverZoneRef = useRef<TierGrade | 'pool' | null>(null);
  const justDraggedRef = useRef(false);
  const dragSessionRef = useRef<{
    movieId: string;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    clientX: number;
    clientY: number;
    offsetX: number;
    offsetY: number;
    active: boolean;
    longPressTimer: number | null;
    rafId: number | null;
  } | null>(null);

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

  const moveMovieTo = useCallback((movieId: string, target: TierGrade | 'pool') => {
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
  }, []);

  const detectDropZone = useCallback((clientX: number, clientY: number): TierGrade | 'pool' | null => {
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      const zone = (el as HTMLElement).dataset?.dropZone;
      if (zone === 'S' || zone === 'A' || zone === 'B' || zone === 'F' || zone === 'pool') {
        return zone;
      }
    }
    return null;
  }, []);

  const updateGhostPosition = useCallback((clientX: number, clientY: number, offsetX: number, offsetY: number) => {
    if (ghostRef.current) {
      ghostRef.current.style.transform = `translate3d(${clientX - offsetX}px, ${clientY - offsetY}px, 0) scale(1.06)`;
    }
  }, []);

  // Cleanup any active drag on unmount
  useEffect(() => {
    return () => {
      const s = dragSessionRef.current;
      if (s?.longPressTimer) window.clearTimeout(s.longPressTimer);
      if (s?.rafId) window.cancelAnimationFrame(s.rafId);
      document.body.classList.remove('is-dragging-poster');
      document.body.style.touchAction = '';
    };
  }, []);

  // Position ghost immediately on the frame it mounts
  useEffect(() => {
    const s = dragSessionRef.current;
    if (draggedMovieId && s?.active) {
      updateGhostPosition(s.clientX, s.clientY, s.offsetX, s.offsetY);
    }
  }, [draggedMovieId, updateGhostPosition]);

  const handleTilePointerDown = (e: React.PointerEvent<HTMLDivElement>, movieId: string) => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const isTouch = e.pointerType === 'touch';

    const session = {
      movieId,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      clientX: e.clientX,
      clientY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      active: false,
      longPressTimer: null as number | null,
      rafId: null as number | null,
    };

    dragSessionRef.current = session;

    const setZoneIfChanged = (zone: TierGrade | 'pool' | null) => {
      if (dragOverZoneRef.current !== zone) {
        dragOverZoneRef.current = zone;
        setDragOverZone(zone);
      }
    };

    const runAutoScrollLoop = () => {
      const curr = dragSessionRef.current;
      if (!curr || !curr.active) return;

      const vh = window.innerHeight;
      const topThreshold = Math.min(140, vh * 0.22);
      const bottomThreshold = Math.min(130, vh * 0.2);

      let delta = 0;
      if (curr.clientY < topThreshold) {
        const ratio = Math.min(1, (topThreshold - curr.clientY) / topThreshold);
        delta = -Math.max(3, Math.pow(ratio, 1.35) * 20);
      } else if (curr.clientY > vh - bottomThreshold) {
        const ratio = Math.min(1, (curr.clientY - (vh - bottomThreshold)) / bottomThreshold);
        delta = Math.max(3, Math.pow(ratio, 1.35) * 20);
      }

      if (delta !== 0) {
        window.scrollBy(0, delta);
        setZoneIfChanged(detectDropZone(curr.clientX, curr.clientY));
      }

      curr.rafId = window.requestAnimationFrame(runAutoScrollLoop);
    };

    const activateDrag = () => {
      const curr = dragSessionRef.current;
      if (!curr || curr.active) return;
      curr.active = true;
      setSelectedPosterId(null);
      setDraggedMovieId(curr.movieId);
      document.body.classList.add('is-dragging-poster');
      if (curr.pointerType === 'touch') {
        document.body.style.touchAction = 'none';
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(18);
          } catch {
            // ignore unsupported vibration
          }
        }
      }
      setZoneIfChanged(detectDropZone(curr.clientX, curr.clientY));
      curr.rafId = window.requestAnimationFrame(runAutoScrollLoop);
    };

    const cleanup = (commitDrop: boolean) => {
      const curr = dragSessionRef.current;
      if (!curr) return;

      if (curr.longPressTimer) window.clearTimeout(curr.longPressTimer);
      if (curr.rafId) window.cancelAnimationFrame(curr.rafId);

      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('keydown', onKeyDown);

      document.body.classList.remove('is-dragging-poster');
      document.body.style.touchAction = '';

      if (curr.active) {
        if (commitDrop) {
          const dropZone = detectDropZone(curr.clientX, curr.clientY) ?? dragOverZoneRef.current;
          if (dropZone) {
            moveMovieTo(curr.movieId, dropZone);
          }
        }
        justDraggedRef.current = true;
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 120);
      }

      dragSessionRef.current = null;
      dragOverZoneRef.current = null;
      setDraggedMovieId(null);
      setDragOverZone(null);
    };

    const onPointerMove = (ev: PointerEvent) => {
      const curr = dragSessionRef.current;
      if (!curr || ev.pointerId !== curr.pointerId) return;

      curr.clientX = ev.clientX;
      curr.clientY = ev.clientY;

      const dist = Math.hypot(ev.clientX - curr.startX, ev.clientY - curr.startY);

      if (!curr.active) {
        if (curr.pointerType === 'touch') {
          // If the user moves finger before long-press finishes, they want to scroll normally
          if (dist > 9) {
            cleanup(false);
          }
          return;
        }
        // Mouse/pen: start drag right after a small 6px threshold
        if (dist >= 6) {
          activateDrag();
        }
      }

      if (curr.active) {
        updateGhostPosition(curr.clientX, curr.clientY, curr.offsetX, curr.offsetY);
        setZoneIfChanged(detectDropZone(curr.clientX, curr.clientY));
      }
    };

    const onTouchMove = (ev: TouchEvent) => {
      const curr = dragSessionRef.current;
      if (curr?.active) {
        // Prevent browser from hijacking drag once long-press drag is active; auto-scroll handles scrolling
        ev.preventDefault();
      }
    };

    const onScroll = () => {
      const curr = dragSessionRef.current;
      if (curr?.active) {
        setZoneIfChanged(detectDropZone(curr.clientX, curr.clientY));
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const curr = dragSessionRef.current;
      if (!curr || ev.pointerId !== curr.pointerId) return;
      curr.clientX = ev.clientX;
      curr.clientY = ev.clientY;
      cleanup(true);
    };

    const onPointerCancel = (ev: PointerEvent) => {
      const curr = dragSessionRef.current;
      if (!curr || ev.pointerId !== curr.pointerId) return;
      cleanup(false);
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        cleanup(false);
      }
    };

    if (isTouch) {
      session.longPressTimer = window.setTimeout(() => {
        activateDrag();
      }, 200);
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('keydown', onKeyDown);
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

  const selectedMovieForDock = useMemo(() => {
    if (!selectedPosterId) return null;
    const movie = movieMap[selectedPosterId];
    if (!movie) return null;
    let currentGrade: TierGrade | 'pool' = 'pool';
    for (const g of ['S', 'A', 'B', 'F'] as TierGrade[]) {
      if (board[g].includes(movie.id)) {
        currentGrade = g;
        break;
      }
    }
    return { movie, currentGrade };
  }, [selectedPosterId, movieMap, board]);

  const draggedMovie = draggedMovieId ? movieMap[draggedMovieId] : null;

  const renderPosterTile = (movie: Movie, currentGrade: TierGrade | 'pool') => {
    const isSelected = selectedPosterId === movie.id;
    const latest = getLatestRating(movie);

    return (
      <div
        key={movie.id}
        className={`tier-poster-tile ${isSelected ? 'is-selected' : ''} ${
          draggedMovieId === movie.id ? 'is-dragging' : ''
        }`}
        onPointerDown={(e) => handleTilePointerDown(e, movie.id)}
        onContextMenu={(e) => {
          // Prevent Android/iOS long-press image menu from interrupting touch drag
          e.preventDefault();
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (justDraggedRef.current) return;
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
              data-drop-zone={tier.grade}
              className={`tier-row ${dragOverZone === tier.grade ? 'is-drag-over' : ''}`}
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
        data-drop-zone="pool"
        className={`tier-pool-section ${dragOverZone === 'pool' ? 'is-drag-over' : ''}`}
      >
        <div className="tier-pool-header">
          <div>
            <h3>Filmes para Rankear ({unrankedMovies.length})</h3>
            <p>
              <strong>PC:</strong> arraste para as faixas (use o scroll ou encoste nas bordas para rolar).{' '}
              <strong>Celular/Tablet:</strong> segure a capa para arrastar ou toque para escolher a nota.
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

      {/* Floating Drag Ghost (follows cursor/finger at 60fps without blocking scroll) */}
      {draggedMovie && (
        <div ref={ghostRef} className="drag-ghost-poster" aria-hidden="true">
          <PosterImage
            src={draggedMovie.posterUrl}
            alt={draggedMovie.title}
            className="tier-poster-img"
          />
          <div className="tier-poster-overlay">
            <span className="tier-poster-name">{draggedMovie.title}</span>
          </div>
        </div>
      )}

      {/* Floating Quick-Assign Dock (works cleanly on PC, Tablet, and Mobile without clipping) */}
      {selectedMovieForDock && !draggedMovie && (
        <div
          className="quick-assign-dock"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="quick-dock-movie">
            <div className="quick-dock-thumb">
              <PosterImage
                src={selectedMovieForDock.movie.posterUrl}
                alt={selectedMovieForDock.movie.title}
              />
            </div>
            <div className="quick-dock-info">
              <strong>{selectedMovieForDock.movie.title}</strong>
              <span>Escolha a nota para este filme</span>
            </div>
            <button
              type="button"
              className="icon-btn quick-dock-close"
              aria-label="Fechar"
              onClick={() => setSelectedPosterId(null)}
            >
              <X size={16} />
            </button>
          </div>

          <div className="quick-dock-buttons">
            {tiers.map((t) => (
              <button
                key={t.grade}
                type="button"
                className={`quick-dock-grade-btn ${
                  selectedMovieForDock.currentGrade === t.grade ? 'active' : ''
                }`}
                style={{ '--tier-color': t.color } as React.CSSProperties}
                onClick={() => {
                  moveMovieTo(selectedMovieForDock.movie.id, t.grade);
                  setSelectedPosterId(null);
                }}
              >
                <span className="quick-dock-letter">{t.grade}</span>
                <span className="quick-dock-label">{t.label}</span>
              </button>
            ))}
            {selectedMovieForDock.currentGrade !== 'pool' && (
              <button
                type="button"
                className="quick-dock-grade-btn quick-dock-remove-btn"
                onClick={() => {
                  moveMovieTo(selectedMovieForDock.movie.id, 'pool');
                  setSelectedPosterId(null);
                }}
              >
                <X size={15} />
                <span>Remover</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
