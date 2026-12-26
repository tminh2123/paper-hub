"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Columns3,
  Copy,
  Download,
  GitCompare,
  Search,
  X,
} from "lucide-react";
import { STATUS_META, type MatrixColumn, type Paper, type PaperStatus } from "@/types/paper";
import {
  downloadTextFile,
  exportAllBibtex,
  exportAllNotesMarkdown,
  exportMatrixCsv,
  exportMatrixLatex,
  exportMatrixMarkdown,
} from "@/lib/exporters";
import { getTagColorClass } from "./TagInput";
import { MatrixColumnsModal } from "./MatrixColumnsModal";

interface MatrixViewProps {
  papers: Paper[];
  columns: MatrixColumn[];
  onOpenPaper: (paper: Paper) => void;
  onUpdatePaper: (id: string, patch: Partial<Paper>) => Promise<void>;
  onSaveColumns: (columns: MatrixColumn[]) => Promise<void>;
}

export function MatrixView({
  papers,
  columns,
  onOpenPaper,
  onUpdatePaper,
  onSaveColumns,
}: MatrixViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PaperStatus | "all">("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [editingCell, setEditingCell] = useState<{
    paperId: string;
    colKey: string;
    value: string;
  } | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [colsModalOpen, setColsModalOpen] = useState(false);
  const [copiedLatex, setCopiedLatex] = useState(false);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    papers.forEach((p) => p.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [papers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return papers.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (tagFilter !== "all" && !p.tags.includes(tagFilter)) return false;
      if (!q) return true;
      const hay = [
        p.title,
        p.authors,
        p.venue,
        p.year ? String(p.year) : "",
        p.tags.join(" "),
        Object.values(p.matrix_fields || {}).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [papers, search, statusFilter, tagFilter]);

  async function commitCellEdit() {
    if (!editingCell) return;
    const { paperId, colKey, value } = editingCell;
    const target = papers.find((p) => p.id === paperId);
    setEditingCell(null);
    if (!target) return;
    const current = target.matrix_fields?.[colKey] || "";
    if (current === value) return;
    await onUpdatePaper(paperId, {
      matrix_fields: {
        ...(target.matrix_fields || {}),
        [colKey]: value,
      },
    });
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
        ? [...prev, id]
        : prev
    );
  }

  const comparedPapers = papers.filter((p) => compareIds.includes(p.id));

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter matrix..."
              className="w-44 rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-indigo-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-950 sm:w-56"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PaperStatus | "all")}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium outline-none dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="all">All Status</option>
            <option value="key">Key Baseline</option>
            <option value="done">Done</option>
            <option value="reading">Reading</option>
            <option value="to_read">To Read</option>
          </select>

          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium outline-none dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="all">All Tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>

          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Compare ({compareIds.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setColsModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <Columns3 className="h-3.5 w-3.5" />
            Columns
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(exportMatrixLatex(filtered, columns));
              setCopiedLatex(true);
              setTimeout(() => setCopiedLatex(false), 1600);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            title="Copy LaTeX booktabs table"
          >
            {copiedLatex ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied .tex
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> LaTeX
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                "literature-matrix.md",
                exportMatrixMarkdown(filtered, columns),
                "text/markdown"
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <Download className="h-3.5 w-3.5" /> MD
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                "literature-matrix.csv",
                exportMatrixCsv(filtered, columns),
                "text/csv"
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                "paperhub-full-notes.md",
                exportAllNotesMarkdown(filtered, columns),
                "text/markdown"
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            title="Export matrix + all paper notes into one Markdown file"
          >
            <Download className="h-3.5 w-3.5" /> All Notes
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile("references.bib", exportAllBibtex(filtered))
            }
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <Download className="h-3.5 w-3.5" /> .bib
          </button>
        </div>
      </div>

      {/* Hint bar */}
      <div className="border-b border-zinc-200 bg-zinc-50 px-4 py-1.5 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
        Tip: Click any cell to edit inline (auto-saves). Select 2–4 checkboxes to
        compare papers side-by-side. Showing <strong>{filtered.length}</strong>{" "}
        paper{filtered.length === 1 ? "" : "s"}.
      </div>

      {/* Scrollable Matrix table */}
      <div className="flex-1 overflow-auto bg-white dark:bg-zinc-900">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-20 bg-zinc-50 text-[11px] uppercase tracking-wide text-zinc-500 shadow-[0_1px_0_0_rgba(0,0,0,0.08)] dark:bg-zinc-950 dark:text-zinc-400">
            <tr>
              <th className="sticky left-0 z-30 w-64 min-w-[240px] border-r border-zinc-200 bg-zinc-50 px-3 py-2.5 font-semibold dark:border-zinc-800 dark:bg-zinc-950">
                Paper
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="min-w-[200px] border-r border-zinc-200 px-3 py-2.5 font-semibold dark:border-zinc-800"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {filtered.map((paper) => {
              const checked = compareIds.includes(paper.id);
              const meta = STATUS_META[paper.status];

              return (
                <tr
                  key={paper.id}
                  className="group align-top hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                >
                  {/* Sticky Paper column */}
                  <td className="sticky left-0 z-10 border-r border-zinc-200 bg-white px-3 py-3 group-hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:group-hover:bg-zinc-900">
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCompare(paper.id)}
                        className="mt-1 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                        title="Select to compare"
                      />
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onOpenPaper(paper)}
                          className="line-clamp-2 text-left text-xs font-semibold leading-snug text-zinc-900 hover:text-indigo-600 dark:text-zinc-100 dark:hover:text-indigo-400"
                        >
                          {paper.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span
                            className={`rounded-full border px-1.5 py-0.2 font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {paper.year && (
                            <span className="text-zinc-500">{paper.year}</span>
                          )}
                          {paper.venue && (
                            <span className="truncate text-zinc-500">
                              · {paper.venue}
                            </span>
                          )}
                        </div>
                        {paper.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {paper.tags.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className={`rounded border px-1.5 py-0.2 text-[10px] ${getTagColorClass(
                                  t
                                )}`}
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Dynamic Matrix cells */}
                  {columns.map((col) => {
                    const isEditing =
                      editingCell?.paperId === paper.id &&
                      editingCell?.colKey === col.key;
                    const value = paper.matrix_fields?.[col.key] || "";

                    return (
                      <td
                        key={col.key}
                        onClick={() => {
                          if (!isEditing) {
                            setEditingCell({
                              paperId: paper.id,
                              colKey: col.key,
                              value,
                            });
                          }
                        }}
                        className="cursor-text border-r border-zinc-200 p-0 dark:border-zinc-800"
                      >
                        {isEditing ? (
                          <textarea
                            autoFocus
                            rows={3}
                            value={editingCell.value}
                            onChange={(e) =>
                              setEditingCell({
                                ...editingCell,
                                value: e.target.value,
                              })
                            }
                            onBlur={commitCellEdit}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                setEditingCell(null);
                              } else if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                commitCellEdit();
                              }
                            }}
                            className="h-full w-full resize-none bg-indigo-50/70 p-2.5 text-xs leading-relaxed outline-none ring-2 ring-inset ring-indigo-500 dark:bg-indigo-950/50"
                          />
                        ) : (
                          <div className="min-h-[64px] whitespace-pre-wrap p-2.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                            {value || (
                              <span className="text-zinc-300 dark:text-zinc-700">
                                Click to add...
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Column customizer modal */}
      <MatrixColumnsModal
        key={colsModalOpen ? "open" : "closed"}
        open={colsModalOpen}
        columns={columns}
        onClose={() => setColsModalOpen(false)}
        onSave={onSaveColumns}
      />

      {/* Side-by-side comparison modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">
                Side-by-Side Paper Comparison ({comparedPapers.length})
              </h3>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800">
                    <th className="w-36 p-2.5 font-semibold text-zinc-500">
                      Dimension
                    </th>
                    {comparedPapers.map((p) => (
                      <th key={p.id} className="min-w-[200px] p-2.5 align-top">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {p.title}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] font-normal text-zinc-500">
                          <span>
                            {p.year} {p.venue && `· ${p.venue}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setCompareOpen(false);
                              onOpenPaper(p);
                            }}
                            className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            <BookOpen className="h-3 w-3" /> Read
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {columns.map((col) => (
                    <tr key={col.key}>
                      <td className="p-2.5 font-semibold text-zinc-500">
                        {col.label}
                      </td>
                      {comparedPapers.map((p) => (
                        <td
                          key={p.id}
                          className="whitespace-pre-wrap p-2.5 leading-relaxed text-zinc-700 dark:text-zinc-300"
                        >
                          {p.matrix_fields?.[col.key] || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
