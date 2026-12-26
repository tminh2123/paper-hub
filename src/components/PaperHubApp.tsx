"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Cloud,
  HardDrive,
  Layers,
  LayoutGrid,
  Library,
  Loader2,
  LogOut,
  Moon,
  Plus,
  Sun,
} from "lucide-react";
import {
  DEFAULT_MATRIX_COLUMNS,
  type MatrixColumn,
  type NewPaperInput,
  type Paper,
} from "@/types/paper";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  createPaper,
  deletePaper,
  fetchMatrixColumns,
  fetchPapers,
  saveMatrixColumns,
  updatePaper,
} from "@/lib/repository";
import { AuthGate } from "./AuthGate";
import { AddPaperModal } from "./AddPaperModal";
import { BatchImportModal } from "./BatchImportModal";
import { LibraryView } from "./LibraryView";
import { MatrixView } from "./MatrixView";
import { PaperReaderView } from "./PaperReaderView";

type ActiveView = "library" | "matrix" | "reader";

export function PaperHubApp() {
  const cloudEnabled = isSupabaseConfigured();

  const [authChecked, setAuthChecked] = useState(!cloudEnabled);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const [papers, setPapers] = useState<Paper[]>([]);
  const [columns, setColumns] = useState<MatrixColumn[]>(DEFAULT_MATRIX_COLUMNS);
  const [view, setView] = useState<ActiveView>("library");
  const [activePaperId, setActivePaperId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Initialize theme
  useEffect(() => {
    const saved = window.localStorage.getItem("paperhub_theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = saved ? saved === "dark" : prefersDark;
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  function toggleTheme() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("paperhub_theme", next ? "dark" : "light");
  }

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    try {
      const [loadedPapers, loadedCols] = await Promise.all([
        fetchPapers(),
        fetchMatrixColumns(),
      ]);
      setPapers(loadedPapers);
      setColumns(loadedCols);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Auth listener when Supabase is configured
  useEffect(() => {
    if (!cloudEnabled) {
      loadWorkspace();
      return;
    }

    const supabase = getSupabaseBrowserClient()!;
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
      setAuthChecked(true);
      if (data.user) {
        loadWorkspace();
      } else {
        setLoadingData(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      if (session?.user) {
        loadWorkspace();
      } else {
        setPapers([]);
      }
    });

    return () => subscription.unsubscribe();
  }, [cloudEnabled, loadWorkspace]);

  const existingTags = useMemo(() => {
    const set = new Set<string>();
    papers.forEach((p) => p.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [papers]);

  const activePaper = useMemo(
    () => papers.find((p) => p.id === activePaperId) || null,
    [papers, activePaperId]
  );

  async function handleCreatePaper(input: NewPaperInput) {
    const created = await createPaper(input);
    setPapers((prev) => [created, ...prev]);
    setActivePaperId(created.id);
    setView("reader");
  }

  async function handleCreateBatchItem(input: NewPaperInput): Promise<Paper> {
    const created = await createPaper(input);
    setPapers((prev) => [created, ...prev]);
    return created;
  }

  async function handleUpdatePaper(id: string, patch: Partial<Paper>) {
    // Optimistic update for responsive editing
    setPapers((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, ...patch, updated_at: new Date().toISOString() } : p
      )
    );
    const updated = await updatePaper(id, patch);
    setPapers((prev) => prev.map((p) => (p.id === id ? updated : p)));
  }

  async function handleDeletePaper(paper: Paper) {
    await deletePaper(paper);
    setPapers((prev) => prev.filter((p) => p.id !== paper.id));
    if (activePaperId === paper.id) {
      setActivePaperId(null);
      setView("library");
    }
  }

  async function handleSaveColumns(nextCols: MatrixColumn[]) {
    const saved = await saveMatrixColumns(nextCols);
    setColumns(saved);
  }

  async function handleSignOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setView("library");
    setActivePaperId(null);
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (cloudEnabled && !userEmail) {
    return <AuthGate onSignedIn={() => loadWorkspace()} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/90 px-3 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/90 sm:px-5">
        <div className="flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={() => setView("library")}
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-indigo-600">
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="text-sm">PaperHub</span>
          </button>

          <nav className="flex items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800/80">
            <button
              type="button"
              onClick={() => setView("library")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                view === "library"
                  ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-white"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <Library className="h-3.5 w-3.5" />
              Library
            </button>
            <button
              type="button"
              onClick={() => setView("matrix")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                view === "matrix"
                  ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-white"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Lit Matrix
            </button>
            {activePaper && (
              <button
                type="button"
                onClick={() => setView("reader")}
                className={`hidden items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition sm:inline-flex ${
                  view === "reader"
                    ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-white"
                    : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Reader
              </button>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Cloud vs Local status pill */}
          <span
            className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium md:inline-flex ${
              cloudEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300"
            }`}
            title={
              cloudEnabled
                ? `Synced to Supabase (${userEmail})`
                : "Running in browser localStorage mode — add Supabase env vars to sync across devices"
            }
          >
            {cloudEnabled ? (
              <>
                <Cloud className="h-3 w-3" /> Cloud Synced
              </>
            ) : (
              <>
                <HardDrive className="h-3 w-3" /> Local Mode
              </>
            )}
          </span>

          <button
            type="button"
            onClick={() => setBatchModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            title="Batch import arXiv links, multiple PDFs, or BibTeX"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Batch</span>
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Add</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            title="Toggle dark/light theme"
          >
            {darkMode ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {cloudEnabled && (
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {loadingData ? (
          <div className="flex h-[60vh] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
          </div>
        ) : view === "reader" && activePaper ? (
          <PaperReaderView
            paper={activePaper}
            columns={columns}
            existingTags={existingTags}
            onBack={() => setView("library")}
            onUpdatePaper={handleUpdatePaper}
          />
        ) : view === "matrix" ? (
          <MatrixView
            papers={papers}
            columns={columns}
            onOpenPaper={(p) => {
              setActivePaperId(p.id);
              setView("reader");
            }}
            onUpdatePaper={handleUpdatePaper}
            onSaveColumns={handleSaveColumns}
          />
        ) : (
          <LibraryView
            papers={papers}
            onOpenPaper={(p) => {
              setActivePaperId(p.id);
              setView("reader");
            }}
            onUpdatePaper={handleUpdatePaper}
            onDeletePaper={handleDeletePaper}
            onAddClick={() => setAddModalOpen(true)}
            onBatchClick={() => setBatchModalOpen(true)}
          />
        )}
      </main>

      <AddPaperModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreate={handleCreatePaper}
        existingTags={existingTags}
      />

      <BatchImportModal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        existingPapers={papers}
        existingTags={existingTags}
        onCreateBatchItem={handleCreateBatchItem}
      />
    </div>
  );
}
