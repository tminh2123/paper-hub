"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Star,
  BookOpen,
  ExternalLink,
  Trash2,
  Tag,
  Plus,
  FileText,
  SlidersHorizontal,
  Layers,
} from "lucide-react";
import { STATUS_META, type Paper, type PaperStatus } from "@/types/paper";
import { getTagColorClass } from "./TagInput";
import { resolvePdfViewerUrl } from "@/lib/repository";

interface LibraryViewProps {
  papers: Paper[];
  onOpenPaper: (paper: Paper) => void;
  onUpdatePaper: (id: string, patch: Partial<Paper>) => Promise<void>;
  onDeletePaper: (paper: Paper) => Promise<void>;
  onAddClick: () => void;
  onBatchClick: () => void;
}

type SortKey = "updated" | "year" | "rating" | "title";

export function LibraryView({
  papers,
  onOpenPaper,
  onUpdatePaper,
  onDeletePaper,
  onAddClick,
  onBatchClick,
}: LibraryViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PaperStatus | "all">("all");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<SortKey>("updated");

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of papers) {
      for (const t of p.tags) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [papers]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: papers.length,
      to_read: 0,
      reading: 0,
      done: 0,
      key: 0,
    };
    for (const p of papers) {
      counts[p.status] = (counts[p.status] || 0) + 1;
    }
    return counts;
  }, [papers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = papers.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (
        selectedTags.length > 0 &&
        !selectedTags.every((t) => p.tags.includes(t))
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        p.title,
        p.authors,
        p.venue,
        p.year ? String(p.year) : "",
        p.arxiv_id,
        p.tags.join(" "),
        p.abstract,
        p.notes_md,
        Object.values(p.matrix_fields || {}).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    return list.sort((a, b) => {
      if (sortBy === "year") return (b.year || 0) - (a.year || 0);
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      if (sortBy === "title") return a.title.localeCompare(b.title);
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [papers, search, statusFilter, selectedTags, sortBy]);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Search + Sort bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, authors, venue, tags, or inside your notes..."
            className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-900"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="bg-transparent font-medium outline-none"
            >
              <option value="updated">Recently Updated</option>
              <option value="year">Newest Year</option>
              <option value="rating">Highest Rating</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
          <button
            type="button"
            onClick={onBatchClick}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Layers className="h-3.5 w-3.5" />
            Batch
          </button>
          <button
            type="button"
            onClick={onAddClick}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Paper
          </button>
        </div>
      </div>

      {/* Status filter pills */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {(
          [
            ["all", "All Papers"],
            ["to_read", "To Read"],
            ["reading", "Reading"],
            ["done", "Done"],
            ["key", "Key Baseline"],
          ] as const
        ).map(([key, label]) => {
          const active = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-indigo-500 dark:bg-indigo-600"
                  : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              {label}
              <span
                className={`rounded-full px-1.5 text-[10px] ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {statusCounts[key] || 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tag cloud filter */}
      {allTags.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400">
            <Tag className="h-3 w-3" /> Tags:
          </span>
          {allTags.map(([tag, count]) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-md border px-2 py-0.5 text-xs font-medium transition ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : getTagColorClass(tag)
                }`}
              >
                #{tag} <span className="opacity-70">({count})</span>
              </button>
            );
          })}
          {selectedTags.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedTags([])}
              className="ml-1 text-xs text-zinc-500 underline hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              Clear tags
            </button>
          )}
        </div>
      )}

      {/* Paper list */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-zinc-300 bg-white/60 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
          <FileText className="mx-auto mb-3 h-8 w-8 text-zinc-300 dark:text-zinc-700" />
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            No matching papers found
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Try clearing your filters or add a new paper from arXiv / PDF.
          </p>
          <button
            type="button"
            onClick={onAddClick}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white dark:bg-indigo-600"
          >
            <Plus className="h-3.5 w-3.5" /> Add First Paper
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3">
          {filtered.map((paper) => {
            const meta = STATUS_META[paper.status];
            const pdfHref = resolvePdfViewerUrl(paper);
            const hasNotes = Boolean(paper.notes_md.trim());

            return (
              <article
                key={paper.id}
                className="group rounded-2xl border border-zinc-200/90 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-800/80"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={paper.status}
                        onChange={(e) =>
                          onUpdatePaper(paper.id, {
                            status: e.target.value as PaperStatus,
                          })
                        }
                        className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium outline-none ${meta.badgeClass}`}
                      >
                        <option value="to_read">To Read</option>
                        <option value="reading">Reading</option>
                        <option value="done">Done</option>
                        <option value="key">Key Baseline</option>
                      </select>

                      {paper.year && (
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {paper.year}
                        </span>
                      )}
                      {paper.venue && (
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {paper.venue}
                        </span>
                      )}
                      {paper.arxiv_id && (
                        <span className="font-mono text-[11px] text-zinc-400">
                          arXiv:{paper.arxiv_id}
                        </span>
                      )}

                      {/* Rating */}
                      <div className="ml-auto flex items-center gap-0.5 sm:ml-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() =>
                              onUpdatePaper(paper.id, {
                                rating: paper.rating === n ? 0 : n,
                              })
                            }
                            className="p-0.5"
                            title={`Rate ${n}/5`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                n <= paper.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-zinc-300 dark:text-zinc-700"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenPaper(paper)}
                      className="mt-2 block text-left text-base font-semibold leading-snug text-zinc-900 transition group-hover:text-indigo-600 dark:text-zinc-100 dark:group-hover:text-indigo-400"
                    >
                      {paper.title}
                    </button>

                    {paper.authors && (
                      <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {paper.authors}
                      </p>
                    )}

                    {(paper.matrix_fields?.method || paper.abstract) && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {paper.matrix_fields?.method
                          ? `${paper.matrix_fields.method}${
                              paper.matrix_fields.metrics
                                ? ` · ${paper.matrix_fields.metrics}`
                                : ""
                            }`
                          : paper.abstract}
                      </p>
                    )}

                    {/* Tags */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {paper.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTag(t)}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getTagColorClass(
                            t
                          )}`}
                        >
                          #{t}
                        </button>
                      ))}
                      {hasNotes && (
                        <span className="ml-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                          • Has notes
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick actions */}
                  <div className="flex shrink-0 items-center gap-1.5 sm:flex-col sm:items-end">
                    <button
                      type="button"
                      onClick={() => onOpenPaper(paper)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-600 dark:bg-zinc-800 dark:hover:bg-indigo-600"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Read & Note
                    </button>
                    <div className="flex items-center gap-1">
                      {pdfHref && (
                        <a
                          href={pdfHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          title="Open PDF in new tab"
                        >
                          PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${paper.title}"?`)) {
                            onDeletePaper(paper);
                          }
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                        title="Delete paper"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
