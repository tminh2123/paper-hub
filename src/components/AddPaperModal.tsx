"use client";

import { useState } from "react";
import { X, Sparkles, Upload, Loader2, FileText } from "lucide-react";
import {
  RESEARCH_NOTE_TEMPLATE,
  type NewPaperInput,
  type PaperStatus,
} from "@/types/paper";
import { uploadPdfFile } from "@/lib/repository";
import { TagInput } from "./TagInput";

interface AddPaperModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: NewPaperInput) => Promise<void>;
  existingTags: string[];
}

export function AddPaperModal({
  open,
  onClose,
  onCreate,
  existingTags,
}: AddPaperModalProps) {
  const [importQuery, setImportQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [authors, setAuthors] = useState("");
  const [year, setYear] = useState<string>(String(new Date().getFullYear()));
  const [venue, setVenue] = useState("");
  const [arxivId, setArxivId] = useState("");
  const [doi, setDoi] = useState("");
  const [url, setUrl] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [abstract, setAbstract] = useState("");
  const [bibtex, setBibtex] = useState("");
  const [status, setStatus] = useState<PaperStatus>("to_read");
  const [tags, setTags] = useState<string[]>([]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [useTemplate, setUseTemplate] = useState(true);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!open) return null;

  function resetForm() {
    setImportQuery("");
    setImportError(null);
    setTitle("");
    setAuthors("");
    setYear(String(new Date().getFullYear()));
    setVenue("");
    setArxivId("");
    setDoi("");
    setUrl("");
    setPdfUrl("");
    setAbstract("");
    setBibtex("");
    setStatus("to_read");
    setTags([]);
    setPdfFile(null);
    setSaveError(null);
  }

  async function handleAutoImport() {
    if (!importQuery.trim()) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: importQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "Import failed");
        return;
      }
      if (data.title) setTitle(data.title);
      if (data.authors) setAuthors(data.authors);
      if (data.year) setYear(String(data.year));
      if (data.venue) setVenue(data.venue);
      if (data.arxiv_id) setArxivId(data.arxiv_id);
      if (data.doi) setDoi(data.doi);
      if (data.url) setUrl(data.url);
      if (data.pdf_url) setPdfUrl(data.pdf_url);
      if (data.abstract) setAbstract(data.abstract);
      if (data.bibtex) setBibtex(data.bibtex);
      if (Array.isArray(data.suggested_tags) && data.suggested_tags.length > 0) {
        const cleaned = data.suggested_tags.map((t: string) =>
          t.toLowerCase().replace(/[^a-z0-9.\-]/g, "-")
        );
        setTags((prev) => Array.from(new Set([...prev, ...cleaned])));
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Network error importing paper"
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setSaveError("Paper title is required.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      let pdf_storage_path = "";
      let finalPdfUrl = pdfUrl.trim();
      if (pdfFile) {
        const uploaded = await uploadPdfFile(pdfFile);
        pdf_storage_path = uploaded.storagePath;
        if (uploaded.pdfUrl) finalPdfUrl = uploaded.pdfUrl;
      }

      await onCreate({
        title: title.trim(),
        authors: authors.trim(),
        year: year.trim() ? parseInt(year.trim(), 10) || null : null,
        venue: venue.trim(),
        arxiv_id: arxivId.trim(),
        doi: doi.trim(),
        url: url.trim(),
        pdf_url: finalPdfUrl,
        pdf_storage_path,
        status,
        rating: 0,
        tags,
        abstract: abstract.trim(),
        notes_md: useTemplate ? RESEARCH_NOTE_TEMPLATE : "",
        bibtex: bibtex.trim(),
        matrix_fields: {},
      });
      resetForm();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to save paper";
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-semibold">Add Paper</h2>
            <p className="text-xs text-zinc-500">
              Paste an arXiv link / DOI to auto-fill, or upload a PDF directly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Auto-import box */}
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5 dark:border-indigo-900/70 dark:bg-indigo-950/30">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Quick Import from arXiv URL / ID or DOI
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={importQuery}
                onChange={(e) => setImportQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAutoImport();
                  }
                }}
                placeholder="e.g. https://arxiv.org/abs/2206.14718 or 2206.14718 or 10.1109/..."
                className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-indigo-800 dark:bg-zinc-950"
              />
              <button
                type="button"
                onClick={handleAutoImport}
                disabled={importing || !importQuery.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Auto-Fill
              </button>
            </div>
            {importError && (
              <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                {importError}
              </p>
            )}
          </div>

          {/* Core metadata */}
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Paper title"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Authors
                </label>
                <input
                  type="text"
                  value={authors}
                  onChange={(e) => setAuthors(e.target.value)}
                  placeholder="First Author, Second Author..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Year
                  </label>
                  <input
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2025"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Venue
                  </label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="MICCAI / CVPR"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PaperStatus)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="to_read">To Read</option>
                  <option value="reading">Reading</option>
                  <option value="done">Done</option>
                  <option value="key">Key Baseline</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Tags
                </label>
                <TagInput
                  tags={tags}
                  onChange={setTags}
                  suggestions={existingTags}
                />
              </div>
            </div>

            {/* PDF URL or Upload */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  PDF Link (arXiv / OpenReview / ...)
                </label>
                <input
                  type="url"
                  value={pdfUrl}
                  onChange={(e) => setPdfUrl(e.target.value)}
                  placeholder="https://arxiv.org/pdf/..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Or Upload Local PDF
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-600 transition hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                  {pdfFile ? (
                    <>
                      <FileText className="h-4 w-4 shrink-0 text-indigo-500" />
                      <span className="truncate">{pdfFile.name}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>Choose .pdf file (optional)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setPdfFile(f);
                      if (f && !title.trim()) {
                        setTitle(f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "));
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Abstract (optional)
              </label>
              <textarea
                rows={3}
                value={abstract}
                onChange={(e) => setAbstract(e.target.value)}
                placeholder="Paper abstract..."
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs leading-relaxed outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                checked={useTemplate}
                onChange={(e) => setUseTemplate(e.target.checked)}
                className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
              />
              Pre-fill with structured Research Note template (Problem, Math, Results, Limitations)
            </label>
          </div>

          {saveError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {saveError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Paper
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
