import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  Heart,
  Plus,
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
import {
  BackupPayload,
  exportBackupJson,
  loadMovies,
  loadSavedTierLists,
  loadTiers,
  saveMovies,
  saveSavedTierLists,
  saveTiers,
} from './utils/storage';
import { generateId } from './utils/helpers';
import { TierListView } from './components/TierListView';
import { CatalogView } from './components/CatalogView';
import { MovieFormModal } from './components/MovieFormModal';
import { MovieDetailModal } from './components/MovieDetailModal';

type ActiveTab = 'tierlist' | 'catalog';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tierlist');
  const [movies, setMovies] = useState<Movie[]>(() => loadMovies());
  const [tiers, setTiers] = useState<TierConfig[]>(() => loadTiers());
  const [savedTierLists, setSavedTierLists] = useState<SavedTierList[]>(() =>
    loadSavedTierLists()
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMovie, setEditingMovie] = useState<Movie | null>(null);
  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveMovies(movies);
  }, [movies]);

  useEffect(() => {
    saveTiers(tiers);
  }, [tiers]);

  useEffect(() => {
    saveSavedTierLists(savedTierLists);
  }, [savedTierLists]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const handleSaveMovie = (movie: Movie) => {
    setMovies((prev) => {
      const exists = prev.some((m) => m.id === movie.id);
      if (exists) {
        return prev.map((m) => (m.id === movie.id ? movie : m));
      }
      return [movie, ...prev];
    });
    setIsFormOpen(false);
    setEditingMovie(null);
    showToast(
      editingMovie
        ? `"${movie.title}" atualizado!`
        : `"${movie.title}" adicionado ao catálogo!`
    );
  };

  const handleDeleteMovie = (movieId: string) => {
    const target = movies.find((m) => m.id === movieId);
    setMovies((prev) => prev.filter((m) => m.id !== movieId));
    if (selectedMovieId === movieId) setSelectedMovieId(null);
    if (target) showToast(`"${target.title}" removido do catálogo.`);
  };

  const handleSaveTierList = (
    tierList: SavedTierList,
    assignments: Record<string, { grade: TierGrade; label: string }>
  ) => {
    setSavedTierLists((prev) => [tierList, ...prev]);

    setMovies((prev) =>
      prev.map((movie) => {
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
      })
    );

    const count = Object.keys(assignments).length;
    setActiveTab('catalog');
    showToast(
      `Tier List "${tierList.name}" salva! ${count} ${
        count === 1 ? 'filme atualizado' : 'filmes atualizados'
      } no catálogo.`
    );
  };

  const handleDeleteSavedTierList = (id: string) => {
    setSavedTierLists((prev) => prev.filter((t) => t.id !== id));
    showToast('Registro da tier list removido.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BackupPayload;
        if (Array.isArray(parsed.movies)) setMovies(parsed.movies);
        if (Array.isArray(parsed.tiers)) setTiers(parsed.tiers);
        if (Array.isArray(parsed.savedTierLists)) setSavedTierLists(parsed.savedTierLists);
        showToast('Backup importado com sucesso!');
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
            onUpdateTiers={setTiers}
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
