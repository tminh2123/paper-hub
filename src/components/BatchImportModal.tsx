"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileCode2,
  FileText,
  Layers,
  Link2,
  Loader2,
  SkipForward,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  RESEARCH_NOTE_TEMPLATE,
  type NewPaperInput,
  type Paper,
  type PaperStatus,
} from "@/types/paper";
import {
  extractBatchIdentifiers,
  parseBibtexEntries,
  type ParsedBibEntry,
} from "@/lib/bibtex";
import { uploadPdfFile } from "@/lib/repository";
import { TagInput } from "./TagInput";

type BatchTab = "links" | "pdfs" | "bibtex";
type ItemState = "queued" | "running" | "done" | "skipped" | "error";

interface BatchProgressItem {
  id: string;
  label: string;
  state: ItemState;
  detail?: string;
}

interface QueuedPdf {
  id: string;
  file: File;
  title: string;
}

interface BatchImportModalProps {
  open: boolean;
  onClose: () => void;
  existingPapers: Paper[];
  existingTags: string[];
  onCreateBatchItem: (input: NewPaperInput) => Promise<Paper>;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function cleanPdfTitle(filename: string): string {
  return filename
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function BatchImportModal({
  open,
  onClose,
  existingPapers,
  existingTags,
  onCreateBatchItem,
}: BatchImportModalProps) {
  const [tab, setTab] = useState<BatchTab>("links");

  // Shared options applied to all imported papers
  const [status, setStatus] = useState<PaperStatus>("to_read");
  const [tags, setTags] = useState<string[]>([]);
  const [useTemplate, setUseTemplate] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // Mode 1: Links / arXiv / DOI
  const [linksText, setLinksText] = useState("");

  // Mode 2: Multiple PDFs
  const [queuedPdfs, setQueuedPdfs] = useState<QueuedPdf[]>([]);
  const [dragOver, setDragOver] = useState(false);

  // Mode 3: BibTeX
  const [bibText, setBibText] = useState("");
  const [deselectedBibKeys, setDeselectedBibKeys] = useState<Set<string>>(
    new Set()
  );

  // Run state
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<BatchProgressItem[]>([]);

  const existingKeys = useMemo(() => {
    const arxivs = new Set<string>();
    const dois = new Set<string>();
    const titles = new Set<string>();
    for (const p of existingPapers) {
      if (p.arxiv_id) arxivs.add(p.arxiv_id.replace(/^arXiv:/i, "").trim().toLowerCase());
      if (p.doi) dois.add(p.doi.trim().toLowerCase());
      if (p.title) titles.add(p.title.trim().toLowerCase());
    }
    return { arxivs, dois, titles };
  }, [existingPapers]);

  const parsedIdentifiers = useMemo(
    () => extractBatchIdentifiers(linksText),
    [linksText]
  );

  const parsedBibEntries: ParsedBibEntry[] = useMemo(
    () => parseBibtexEntries(bibText),
    [bibText]
  );

  if (!open) return null;

  function addPdfFiles(files: FileList | File[]) {
    const pdfs = Array.from(files).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (pdfs.length === 0) return;
    setQueuedPdfs((prev) => [
      ...prev,
      ...pdfs.map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        title: cleanPdfTitle(file.name),
      })),
    ]);
  }

  function updateItem(id: string, patch: Partial<BatchProgressItem>) {
    setProgress((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  }

  async function runLinksImport() {
    if (parsedIdentifiers.length === 0) return;
    setRunning(true);
    const items: BatchProgressItem[] = parsedIdentifiers.map((raw, i) => ({
      id: `link-${i}`,
      label: raw,
      state: "queued",
    }));
    setProgress(items);

    const seenArxiv = new Set(existingKeys.arxivs);
    const seenDoi = new Set(existingKeys.dois);
    const seenTitle = new Set(existingKeys.titles);

    for (let i = 0; i < parsedIdentifiers.length; i++) {
      const query = parsedIdentifiers[i];
      const itemId = `link-${i}`;
      updateItem(itemId, { state: "running", detail: "Fetching metadata..." });

      try {
        const res = await fetch("/api/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
        });
        const data = await res.json();
        if (!res.ok) {
          updateItem(itemId, {
            state: "error",
            detail: data.error || "Import failed",
          });
          continue;
        }

        const normArxiv = (data.arxiv_id || "").trim().toLowerCase();
        const normDoi = (data.doi || "").trim().toLowerCase();
        const normTitle = (data.title || "").trim().toLowerCase();

        if (
          skipDuplicates &&
          ((normArxiv && seenArxiv.has(normArxiv)) ||
            (normDoi && seenDoi.has(normDoi)) ||
            (normTitle && seenTitle.has(normTitle)))
        ) {
          updateItem(itemId, {
            state: "skipped",
            label: data.title || query,
            detail: "Already in library",
          });
          continue;
        }

        const suggestedTags = Array.isArray(data.suggested_tags)
          ? data.suggested_tags.map((t: string) =>
              t.toLowerCase().replace(/[^a-z0-9.\-]/g, "-")
            )
          : [];
        const mergedTags = Array.from(new Set([...tags, ...suggestedTags]));

        await onCreateBatchItem({
          title: data.title || query,
          authors: data.authors || "",
          year: data.year ?? null,
          venue: data.venue || "",
          arxiv_id: data.arxiv_id || "",
          doi: data.doi || "",
          url: data.url || "",
          pdf_url: data.pdf_url || "",
          pdf_storage_path: "",
          status,
          rating: 0,
          tags: mergedTags,
          abstract: data.abstract || "",
          notes_md: useTemplate ? RESEARCH_NOTE_TEMPLATE : "",
          bibtex: data.bibtex || "",
          matrix_fields: {},
        });

        if (normArxiv) seenArxiv.add(normArxiv);
        if (normDoi) seenDoi.add(normDoi);
        if (normTitle) seenTitle.add(normTitle);

        updateItem(itemId, {
          state: "done",
          label: data.title || query,
          detail: data.arxiv_id ? "Added (0 MB storage)" : "Added",
        });

        // Gentle pacing for arXiv / Crossref APIs
        if (i < parsedIdentifiers.length - 1) {
          await new Promise((r) => setTimeout(r, 350));
        }
      } catch (err) {
        updateItem(itemId, {
          state: "error",
          detail: err instanceof Error ? err.message : "Failed",
        });
      }
    }

    setRunning(false);
  }

  async function runPdfsImport() {
    if (queuedPdfs.length === 0) return;
    setRunning(true);
    const items: BatchProgressItem[] = queuedPdfs.map((q) => ({
      id: q.id,
      label: q.title,
      state: "queued",
      detail: formatMb(q.file.size),
    }));
    setProgress(items);

    const seenTitle = new Set(existingKeys.titles);

    for (const q of queuedPdfs) {
      const normTitle = q.title.trim().toLowerCase();
      if (skipDuplicates && seenTitle.has(normTitle)) {
        updateItem(q.id, { state: "skipped", detail: "Already in library" });
        continue;
      }

      updateItem(q.id, { state: "running", detail: `Uploading ${formatMb(q.file.size)}...` });
      try {
        const uploaded = await uploadPdfFile(q.file);
        await onCreateBatchItem({
          title: q.title.trim() || cleanPdfTitle(q.file.name),
          authors: "",
          year: new Date().getFullYear(),
          venue: "",
          arxiv_id: "",
          doi: "",
          url: "",
          pdf_url: uploaded.pdfUrl,
          pdf_storage_path: uploaded.storagePath,
          status,
          rating: 0,
          tags,
          abstract: "",
          notes_md: useTemplate ? RESEARCH_NOTE_TEMPLATE : "",
          bibtex: "",
          matrix_fields: {},
        });
        seenTitle.add(normTitle);
        updateItem(q.id, { state: "done", detail: "Uploaded & saved" });
      } catch (err) {
        updateItem(q.id, {
          state: "error",
          detail: err instanceof Error ? err.message : "Upload failed",
        });
      }
    }

    setRunning(false);
  }

  async function runBibtexImport() {
    const selected = parsedBibEntries.filter(
      (e) => !deselectedBibKeys.has(e.key)
    );
    if (selected.length === 0) return;
    setRunning(true);
    const items: BatchProgressItem[] = selected.map((e, i) => ({
      id: `bib-${i}`,
      label: e.title,
      state: "queued",
    }));
    setProgress(items);

    const seenArxiv = new Set(existingKeys.arxivs);
    const seenDoi = new Set(existingKeys.dois);
    const seenTitle = new Set(existingKeys.titles);

    for (let i = 0; i < selected.length; i++) {
      const entry = selected[i];
      const itemId = `bib-${i}`;
      const normArxiv = entry.arxiv_id.toLowerCase();
      const normDoi = entry.doi.toLowerCase();
      const normTitle = entry.title.toLowerCase();

      if (
        skipDuplicates &&
        ((normArxiv && seenArxiv.has(normArxiv)) ||
          (normDoi && seenDoi.has(normDoi)) ||
          seenTitle.has(normTitle))
      ) {
        updateItem(itemId, { state: "skipped", detail: "Already in library" });
        continue;
      }

      updateItem(itemId, { state: "running", detail: "Saving..." });
      try {
        await onCreateBatchItem({
          title: entry.title,
          authors: entry.authors,
          year: entry.year,
          venue: entry.venue,
          arxiv_id: entry.arxiv_id,
          doi: entry.doi,
          url: entry.url,
          pdf_url: entry.pdf_url,
          pdf_storage_path: "",
          status,
          rating: 0,
          tags,
          abstract: entry.abstract,
          notes_md: useTemplate ? RESEARCH_NOTE_TEMPLATE : "",
          bibtex: entry.bibtex,
          matrix_fields: {},
        });
        if (normArxiv) seenArxiv.add(normArxiv);
        if (normDoi) seenDoi.add(normDoi);
        seenTitle.add(normTitle);
        updateItem(itemId, {
          state: "done",
          detail: entry.arxiv_id ? "Added with arXiv PDF (0 MB)" : "Added",
        });
      } catch (err) {
        updateItem(itemId, {
          state: "error",
          detail: err instanceof Error ? err.message : "Save failed",
        });
      }
    }

    setRunning(false);
  }

  function handleStart() {
    if (tab === "links") runLinksImport();
    else if (tab === "pdfs") runPdfsImport();
    else runBibtexImport();
  }

  function handleCloseAndReset() {
    if (running) return;
    setProgress([]);
    setLinksText("");
    setQueuedPdfs([]);
    setBibText("");
    setDeselectedBibKeys(new Set());
    onClose();
  }

  const totalPdfBytes = queuedPdfs.reduce((acc, q) => acc + q.file.size, 0);
  const selectedBibCount = parsedBibEntries.filter(
    (e) => !deselectedBibKeys.has(e.key)
  ).length;
  const readyCount =
    tab === "links"
      ? parsedIdentifiers.length
      : tab === "pdfs"
      ? queuedPdfs.length
      : selectedBibCount;

  const doneCount = progress.filter((p) => p.state === "done").length;
  const skippedCount = progress.filter((p) => p.state === "skipped").length;
  const errorCount = progress.filter((p) => p.state === "error").length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Batch Import Papers</h2>
              <p className="text-xs text-zinc-500">
                Import multiple arXiv/DOI links (0 MB storage), multiple PDFs, or a .bib file.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={handleCloseAndReset}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex gap-1 border-b border-zinc-200 bg-zinc-50 px-5 py-2 dark:border-zinc-800 dark:bg-zinc-950">
          {(
            [
              ["links", "arXiv / DOI Links", Link2],
              ["pdfs", "Multiple PDFs", Upload],
              ["bibtex", "BibTeX (.bib)", FileCode2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              disabled={running}
              onClick={() => {
                setTab(id);
                setProgress([]);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === id
                  ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Mode 1: Links */}
          {tab === "links" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Paste arXiv URLs, arXiv IDs, or DOIs (one per line)
              </label>
              <textarea
                rows={6}
                disabled={running}
                value={linksText}
                onChange={(e) => setLinksText(e.target.value)}
                placeholder={`https://arxiv.org/abs/2206.14718\n2305.12345\n10.1109/TMI.2023.3291719`}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs leading-relaxed outline-none focus:border-indigo-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-950"
              />
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Detected <strong>{parsedIdentifiers.length}</strong> unique item
                {parsedIdentifiers.length === 1 ? "" : "s"}. arXiv papers stream
                directly from arxiv.org and use <strong>0 MB</strong> Supabase
                storage.
              </p>
            </div>
          )}

          {/* Mode 2: Multiple PDFs */}
          {tab === "pdfs" && (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (!running && e.dataTransfer.files) {
                    addPdfFiles(e.dataTransfer.files);
                  }
                }}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                  dragOver
                    ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
                    : "border-zinc-300 bg-zinc-50/60 dark:border-zinc-700 dark:bg-zinc-950"
                }`}
              >
                <Upload className="mb-2 h-6 w-6 text-zinc-400" />
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Drag & drop multiple PDF files here
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  Up to 50 MB per file (Supabase Free storage limit: 1 GB total)
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-indigo-600 dark:hover:bg-indigo-500">
                  <Upload className="h-3.5 w-3.5" />
                  Select PDF Files
                  <input
                    type="file"
                    multiple
                    disabled={running}
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) addPdfFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              {queuedPdfs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>
                      <strong>{queuedPdfs.length}</strong> PDF
                      {queuedPdfs.length === 1 ? "" : "s"} queued (
                      {formatMb(totalPdfBytes)} total)
                    </span>
                    {!running && (
                      <button
                        type="button"
                        onClick={() => setQueuedPdfs([])}
                        className="text-rose-500 hover:underline"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {queuedPdfs.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950"
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                        <input
                          type="text"
                          disabled={running}
                          value={q.title}
                          onChange={(e) =>
                            setQueuedPdfs((prev) =>
                              prev.map((item) =>
                                item.id === q.id
                                  ? { ...item, title: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                        />
                        <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                          {formatMb(q.file.size)}
                        </span>
                        {!running && (
                          <button
                            type="button"
                            onClick={() =>
                              setQueuedPdfs((prev) =>
                                prev.filter((item) => item.id !== q.id)
                              )
                            }
                            className="rounded p-1 text-zinc-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mode 3: BibTeX */}
          {tab === "bibtex" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Paste BibTeX entries or load a .bib file
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  <Upload className="h-3 w-3" />
                  Load .bib file
                  <input
                    type="file"
                    accept=".bib,.txt,text/plain"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) {
                        const text = await f.text();
                        setBibText(text);
                        setDeselectedBibKeys(new Set());
                      }
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={5}
                disabled={running}
                value={bibText}
                onChange={(e) => setBibText(e.target.value)}
                placeholder="@article{li2023lvit, title={...}, author={...}, year={2023}}"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-relaxed outline-none focus:border-indigo-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-950"
              />

              {parsedBibEntries.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-zinc-500">
                    Parsed <strong>{parsedBibEntries.length}</strong> entries (
                    <strong>{selectedBibCount}</strong> selected):
                  </p>
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 p-2 dark:border-zinc-800">
                    {parsedBibEntries.map((entry) => {
                      const checked = !deselectedBibKeys.has(entry.key);
                      return (
                        <label
                          key={entry.key}
                          className="flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <input
                            type="checkbox"
                            disabled={running}
                            checked={checked}
                            onChange={() => {
                              setDeselectedBibKeys((prev) => {
                                const next = new Set(prev);
                                if (next.has(entry.key)) next.delete(entry.key);
                                else next.add(entry.key);
                                return next;
                              });
                            }}
                            className="mt-0.5 rounded border-zinc-300 text-indigo-600"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium">
                              {entry.title}
                            </div>
                            <div className="truncate text-[11px] text-zinc-400">
                              {entry.year || "n.d."}{" "}
                              {entry.venue && `· ${entry.venue}`}{" "}
                              {entry.arxiv_id && `· arXiv:${entry.arxiv_id}`}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Shared metadata applied to all batch items */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Status for all
              </label>
              <select
                disabled={running}
                value={status}
                onChange={(e) => setStatus(e.target.value as PaperStatus)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="to_read">To Read</option>
                <option value="reading">Reading</option>
                <option value="done">Done</option>
                <option value="key">Key Baseline</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Common Tags
              </label>
              <TagInput
                tags={tags}
                onChange={setTags}
                suggestions={existingTags}
                placeholder="e.g. survey, baseline..."
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                <input
                  type="checkbox"
                  disabled={running}
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="rounded border-zinc-300 text-indigo-600"
                />
                Skip duplicates already in library
              </label>
              <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                <input
                  type="checkbox"
                  disabled={running}
                  checked={useTemplate}
                  onChange={(e) => setUseTemplate(e.target.checked)}
                  className="rounded border-zinc-300 text-indigo-600"
                />
                Pre-fill note template
              </label>
            </div>
          </div>

          {/* Live Progress Log */}
          {progress.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium">
                <span>Import Progress</span>
                <span className="text-[11px] text-zinc-500">
                  {doneCount} added
                  {skippedCount > 0 && ` · ${skippedCount} skipped`}
                  {errorCount > 0 && ` · ${errorCount} failed`}
                </span>
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950">
                {progress.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs dark:bg-zinc-900"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {item.state === "running" && (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-500" />
                      )}
                      {item.state === "done" && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      )}
                      {item.state === "skipped" && (
                        <SkipForward className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      )}
                      {item.state === "error" && (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                      )}
                      {item.state === "queued" && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                      )}
                      <span className="truncate font-medium">{item.label}</span>
                    </div>
                    {item.detail && (
                      <span
                        className={`shrink-0 text-[11px] ${
                          item.state === "error"
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-zinc-400"
                        }`}
                      >
                        {item.detail}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <button
            type="button"
            disabled={running}
            onClick={handleCloseAndReset}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {progress.length > 0 && !running ? "Done" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={running || readyCount === 0}
            onClick={handleStart}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            {running && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {running
              ? "Importing..."
              : `Import ${readyCount} Paper${readyCount === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
