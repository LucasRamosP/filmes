import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  Film,
  Heart,
  Loader2,
  Plus,
  RefreshCw,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  Movie,
  RatingHistoryEntry,
  SavedTierList,
  TierConfig,
  TierGrade,
} from './types';
import { INITIAL_MOVIES } from './data/initialMovies';
import {
  BackupPayload,
  exportBackupJson,
  hasStoredLocalMovies,
  loadMovies,
  loadSavedTierLists,
  loadTiers,
  normalizeMoviesList,
  normalizeSavedTierLists,
  normalizeTiersList,
  saveMovies,
  saveSavedTierLists,
  saveTiers,
} from './utils/storage';
import { generateId } from './utils/helpers';
import {
  CloudAppState,
  fetchCloudState,
  saveCloudState,
} from './services/cloudSync';
import { TierListView } from './components/TierListView';
import { CatalogView } from './components/CatalogView';
import { MovieFormModal } from './components/MovieFormModal';
import { MovieDetailModal } from './components/MovieDetailModal';

type ActiveTab = 'tierlist' | 'catalog';
type SyncStatus = 'loading' | 'synced' | 'saving' | 'offline';

function isDifferentFromInitial(
  movies: Movie[],
  savedLists: SavedTierList[]
): boolean {
  if (savedLists.length > 0) return true;
  if (movies.length !== INITIAL_MOVIES.length) return true;
  const initialIds = new Set(INITIAL_MOVIES.map((m) => m.id));
  for (const m of movies) {
    if (!initialIds.has(m.id)) return true;
    if (m.ratingHistory && m.ratingHistory.length > 0) return true;
  }
  return false;
}

function getMovieIdsSignature(movies: Movie[]): string {
  return movies
    .map((m) => `${m.id}:${m.title}:${m.ratingHistory?.length ?? 0}`)
    .sort()
    .join('|');
}

export const App: React.FC = () => {
  const hadLocalOnBootRef = useRef<boolean>(hasStoredLocalMovies());

  const [activeTab, setActiveTab] = useState<ActiveTab>('tierlist');
  const [movies, setMovies] = useState<Movie[]>(() => loadMovies());
  const [tiers, setTiers] = useState<TierConfig[]>(() => loadTiers());
  const [savedTierLists, setSavedTierLists] = useState<SavedTierList[]>(() =>
    loadSavedTierLists()
  );

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [pendingCloudConflict, setPendingCloudConflict] =
    useState<CloudAppState | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMovie, setEditingMovie] = useState<Movie | null>(null);
  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  const persistToCloud = useCallback(
    async (
      nextMovies: Movie[],
      nextTiers: TierConfig[],
      nextSavedLists: SavedTierList[]
    ) => {
      setSyncStatus('saving');
      const res = await saveCloudState(nextMovies, nextTiers, nextSavedLists);
      setSyncStatus(res.ok ? 'synced' : 'offline');
      return res.ok;
    },
    []
  );

  // Mirror state locally on every change (offline safety)
  useEffect(() => {
    saveMovies(movies);
  }, [movies]);

  useEffect(() => {
    saveTiers(tiers);
  }, [tiers]);

  useEffect(() => {
    saveSavedTierLists(savedTierLists);
  }, [savedTierLists]);

  // Hydrate / sync with Vercel Blob cloud on startup
  useEffect(() => {
    let cancelled = false;

    async function initCloudSync() {
      const localMovies = loadMovies();
      const localTiers = loadTiers();
      const localLists = loadSavedTierLists();
      const localIsCustomized =
        hadLocalOnBootRef.current &&
        isDifferentFromInitial(localMovies, localLists);

      const res = await fetchCloudState();
      if (cancelled) return;

      if (!res.available) {
        setSyncStatus('offline');
        return;
      }

      if (res.exists && res.data) {
        const cloudMovies = normalizeMoviesList(res.data.movies ?? []);
        const cloudTiers = normalizeTiersList(res.data.tiers ?? []);
        const cloudLists = normalizeSavedTierLists(
          res.data.savedTierLists ?? []
        );

        const localDiffersFromCloud =
          getMovieIdsSignature(localMovies) !==
            getMovieIdsSignature(cloudMovies) ||
          localLists.length !== cloudLists.length;

        if (localIsCustomized && localDiffersFromCloud) {
          // Protect customized local data (e.g., from an older origin) — ask before overwriting!
          setPendingCloudConflict({
            movies: cloudMovies,
            tiers: cloudTiers,
            savedTierLists: cloudLists,
            updatedAt: res.data.updatedAt,
          });
          setSyncStatus('synced');
          return;
        }

        setMovies(cloudMovies);
        setTiers(cloudTiers);
        setSavedTierLists(cloudLists);
        setSyncStatus('synced');
      } else {
        // Cloud has no saved state yet
        if (localIsCustomized) {
          // Auto-backup existing customized local data into the cloud!
          const ok = await persistToCloud(localMovies, localTiers, localLists);
          if (!cancelled && ok) {
            showToast('Seus filmes e notas foram sincronizados na nuvem!');
          }
        } else {
          setSyncStatus('synced');
        }
      }
    }

    initCloudSync();
    return () => {
      cancelled = true;
    };
  }, [persistToCloud, showToast]);

  const handleManualRefreshCloud = async () => {
    setSyncStatus('loading');
    const res = await fetchCloudState();
    if (!res.available) {
      setSyncStatus('offline');
      showToast('Sem conexão com a nuvem agora (usando dados locais).');
      return;
    }
    if (res.exists && res.data) {
      const cloudMovies = normalizeMoviesList(res.data.movies ?? []);
      const cloudTiers = normalizeTiersList(res.data.tiers ?? []);
      const cloudLists = normalizeSavedTierLists(res.data.savedTierLists ?? []);
      setMovies(cloudMovies);
      setTiers(cloudTiers);
      setSavedTierLists(cloudLists);
      setPendingCloudConflict(null);
      setSyncStatus('synced');
      showToast('Catálogo sincronizado com a nuvem!');
    } else {
      setSyncStatus('synced');
      showToast('Nuvem conectada! Salve qualquer alteração para sincronizar.');
    }
  };

  const handlePushLocalToCloud = async () => {
    const ok = await persistToCloud(movies, tiers, savedTierLists);
    setPendingCloudConflict(null);
    if (ok) {
      showToast('Dados deste navegador recuperados e salvos na nuvem!');
    } else {
      showToast('Erro ao salvar na nuvem. Tente novamente.');
    }
  };

  const handleUseCloudVersion = () => {
    if (!pendingCloudConflict) return;
    setMovies(pendingCloudConflict.movies);
    setTiers(pendingCloudConflict.tiers);
    setSavedTierLists(pendingCloudConflict.savedTierLists);
    setPendingCloudConflict(null);
    showToast('Dados atualizados a partir da nuvem!');
  };

  const handleUpdateTiers = (nextTiers: TierConfig[]) => {
    setTiers(nextTiers);
    void persistToCloud(movies, nextTiers, savedTierLists);
  };

  const handleSaveMovie = (movie: Movie) => {
    const exists = movies.some((m) => m.id === movie.id);
    const nextMovies = exists
      ? movies.map((m) => (m.id === movie.id ? movie : m))
      : [movie, ...movies];

    setMovies(nextMovies);
    setIsFormOpen(false);
    setEditingMovie(null);
    void persistToCloud(nextMovies, tiers, savedTierLists);
    showToast(
      editingMovie
        ? `"${movie.title}" atualizado e salvo na nuvem!`
        : `"${movie.title}" adicionado e salvo na nuvem!`
    );
  };

  const handleDeleteMovie = (movieId: string) => {
    const target = movies.find((m) => m.id === movieId);
    const nextMovies = movies.filter((m) => m.id !== movieId);
    setMovies(nextMovies);
    if (selectedMovieId === movieId) setSelectedMovieId(null);
    void persistToCloud(nextMovies, tiers, savedTierLists);
    if (target) showToast(`"${target.title}" removido do catálogo.`);
  };

  const handleSaveTierList = (
    tierList: SavedTierList,
    assignments: Record<string, { grade: TierGrade; label: string }>
  ) => {
    const nextSavedLists = [tierList, ...savedTierLists];
    const nextMovies = movies.map((movie) => {
      const assigned = assignments[movie.id];
      if (!assigned) return movie;

      const newEntry: RatingHistoryEntry = {
        id: generateId('rate'),
        grade: assigned.grade,
        tierLabel: assigned.label,
        tierListId: tierList.id,
        tierListName: tierList.name,
        scope: tierList.scope,
        savedAt: tierList.savedAt,
      };

      return {
        ...movie,
        ratingHistory: [...movie.ratingHistory, newEntry],
      };
    });

    setSavedTierLists(nextSavedLists);
    setMovies(nextMovies);
    void persistToCloud(nextMovies, tiers, nextSavedLists);

    const count = Object.keys(assignments).length;
    setActiveTab('catalog');
    showToast(
      `Tier List "${tierList.name}" salva na nuvem! ${count} ${
        count === 1 ? 'filme atualizado' : 'filmes atualizados'
      }.`
    );
  };

  const handleDeleteSavedTierList = (id: string) => {
    const nextSavedLists = savedTierLists.filter((t) => t.id !== id);
    setSavedTierLists(nextSavedLists);
    void persistToCloud(movies, tiers, nextSavedLists);
    showToast('Registro da tier list removido.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BackupPayload;
        const nextMovies = Array.isArray(parsed.movies)
          ? normalizeMoviesList(parsed.movies)
          : movies;
        const nextTiers = Array.isArray(parsed.tiers)
          ? normalizeTiersList(parsed.tiers)
          : tiers;
        const nextSavedLists = Array.isArray(parsed.savedTierLists)
          ? normalizeSavedTierLists(parsed.savedTierLists)
          : savedTierLists;

        setMovies(nextMovies);
        setTiers(nextTiers);
        setSavedTierLists(nextSavedLists);
        setPendingCloudConflict(null);
        void persistToCloud(nextMovies, nextTiers, nextSavedLists);
        showToast('Backup importado e salvo na nuvem com sucesso!');
      } catch {
        alert('Arquivo de backup inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const selectedMovie = movies.find((m) => m.id === selectedMovieId) ?? null;

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-logo-wrap">
              <img
                src="/logo.jpeg"
                alt="Luane Filmes"
                className="brand-logo-img"
              />
            </div>
            <div className="brand-text">
              <h1 className="brand-title">
                Luane Filmes <Heart size={14} className="brand-heart" />
              </h1>
              <span className="brand-sub">Tier List & Catálogo do Casal</span>
            </div>
          </div>

          <nav className="main-nav" aria-label="Navegação principal">
            <button
              className={`nav-tab ${activeTab === 'tierlist' ? 'active' : ''}`}
              onClick={() => setActiveTab('tierlist')}
            >
              <Trophy size={17} />
              <span>Tier List</span>
            </button>
            <button
              className={`nav-tab ${activeTab === 'catalog' ? 'active' : ''}`}
              onClick={() => setActiveTab('catalog')}
            >
              <Film size={17} />
              <span>Catálogo</span>
              <span className="nav-badge">{movies.length}</span>
            </button>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className={`sync-pill sync-${syncStatus}`}
              onClick={handleManualRefreshCloud}
              title="Clique para sincronizar com a nuvem"
            >
              {syncStatus === 'loading' || syncStatus === 'saving' ? (
                <Loader2 size={14} className="sync-spin" />
              ) : syncStatus === 'synced' ? (
                <Cloud size={14} />
              ) : (
                <CloudOff size={14} />
              )}
              <span className="hide-sm">
                {syncStatus === 'loading'
                  ? 'Carregando...'
                  : syncStatus === 'saving'
                  ? 'Salvando...'
                  : syncStatus === 'synced'
                  ? 'Nuvem'
                  : 'Local'}
              </span>
            </button>

            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingMovie(null);
                setIsFormOpen(true);
              }}
            >
              <Plus size={16} /> <span className="hide-sm">Novo Filme</span>
            </button>
            <button
              className="icon-btn"
              title="Exportar backup (JSON)"
              onClick={() => exportBackupJson(movies, tiers, savedTierLists)}
            >
              <Download size={17} />
            </button>
            <button
              className="icon-btn"
              title="Importar backup (JSON)"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={17} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportBackup}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        {pendingCloudConflict && (
          <div className="recovery-banner">
            <div className="recovery-banner-text">
              <strong>Dados locais encontrados neste navegador!</strong>
              <span>
                Este navegador tem {movies.length} filmes salvos localmente,
                enquanto a nuvem tem {pendingCloudConflict.movies.length} filmes.
                Deseja enviar os dados deste navegador para a nuvem?
              </span>
            </div>
            <div className="recovery-banner-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handlePushLocalToCloud}
              >
                <Cloud size={15} /> Enviar para a nuvem (Recuperar)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleUseCloudVersion}
              >
                <RefreshCw size={14} /> Usar versão da nuvem
              </button>
            </div>
          </div>
        )}

        <section className="cinema-hero-banner">
          <img
            src="/logo.jpeg"
            alt="Luane Filmes no cinema"
            className="cinema-hero-bg"
          />
          <div className="cinema-hero-scrim" />
          <div className="cinema-hero-content">
            <span className="cinema-hero-kicker">Nosso Diário de Cinema</span>
            <h2 className="cinema-hero-title">Luane Filmes</h2>
            <p className="cinema-hero-desc">
              {movies.length} filmes registrados • Monte tier lists, salve notas e guarde cada sessão juntos.
            </p>
          </div>
        </section>

        {activeTab === 'tierlist' ? (
          <TierListView
            movies={movies}
            tiers={tiers}
            savedTierLists={savedTierLists}
            onUpdateTiers={handleUpdateTiers}
            onSaveTierList={handleSaveTierList}
            onDeleteSavedTierList={handleDeleteSavedTierList}
          />
        ) : (
          <CatalogView
            movies={movies}
            tiers={tiers}
            onAddMovie={() => {
              setEditingMovie(null);
              setIsFormOpen(true);
            }}
            onEditMovie={(movie) => {
              setEditingMovie(movie);
              setIsFormOpen(true);
            }}
            onDeleteMovie={handleDeleteMovie}
            onSelectMovie={(movie) => setSelectedMovieId(movie.id)}
          />
        )}
      </main>

      {/* Add/Edit Movie Modal */}
      {isFormOpen && (
        <MovieFormModal
          movie={editingMovie}
          onSave={handleSaveMovie}
          onClose={() => {
            setIsFormOpen(false);
            setEditingMovie(null);
          }}
        />
      )}

      {/* Movie Detail & Rating History Modal */}
      {selectedMovie && (
        <MovieDetailModal
          movie={selectedMovie}
          tiers={tiers}
          onEdit={(m) => {
            setEditingMovie(m);
            setIsFormOpen(true);
          }}
          onDelete={handleDeleteMovie}
          onClose={() => setSelectedMovieId(null)}
        />
      )}

      {/* Toast Notification */}
      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
};

export default App;
