"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FileText,
  ImagePlus,
  LayoutGrid,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  RESEARCH_NOTE_TEMPLATE,
  STATUS_META,
  type MatrixColumn,
  type Paper,
  type PaperStatus,
} from "@/types/paper";
import {
  resolvePdfViewerUrl,
  uploadNoteImage,
  uploadPdfFile,
} from "@/lib/repository";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { TagInput } from "./TagInput";

interface PaperReaderViewProps {
  paper: Paper;
  columns: MatrixColumn[];
  existingTags: string[];
  onBack: () => void;
  onUpdatePaper: (id: string, patch: Partial<Paper>) => Promise<void>;
}

type RightTab = "notes" | "matrix" | "info";
type NoteMode = "write" | "split" | "preview";
type MobilePane = "pdf" | "workspace";

export function PaperReaderView({
  paper,
  columns,
  existingTags,
  onBack,
  onUpdatePaper,
}: PaperReaderViewProps) {
  const [notes, setNotes] = useState(paper.notes_md);
  const [matrixFields, setMatrixFields] = useState<Record<string, string>>(
    paper.matrix_fields || {}
  );
  const [rightTab, setRightTab] = useState<RightTab>("notes");
  const [noteMode, setNoteMode] = useState<NoteMode>("write");
  const [showPdf, setShowPdf] = useState(true);
  const [mobilePane, setMobilePane] = useState<MobilePane>("workspace");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty">(
    "saved"
  );
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copiedBib, setCopiedBib] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync local state when switching to a different paper
  useEffect(() => {
    setNotes(paper.notes_md);
    setMatrixFields(paper.matrix_fields || {});
    setSaveState("saved");
  }, [paper.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function scheduleSave(patch: Partial<Paper>) {
    setSaveState("dirty");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      setSaveState("saving");
      try {
        await onUpdatePaper(paper.id, patch);
        setSaveState("saved");
      } catch {
        setSaveState("dirty");
      }
    }, 650);
  }

  function handleNotesChange(next: string) {
    setNotes(next);
    scheduleSave({ notes_md: next });
  }

  function handleMatrixCellChange(key: string, value: string) {
    const next = { ...matrixFields, [key]: value };
    setMatrixFields(next);
    scheduleSave({ matrix_fields: next });
  }

  async function insertImageFile(file: File) {
    setUploadingImg(true);
    setUploadError(null);
    try {
      const url = await uploadNoteImage(file);
      const snippet = `\n![figure](${url})\n`;
      const el = textareaRef.current;
      if (el) {
        const start = el.selectionStart ?? notes.length;
        const end = el.selectionEnd ?? notes.length;
        const next = notes.slice(0, start) + snippet + notes.slice(end);
        handleNotesChange(next);
      } else {
        handleNotesChange(notes + snippet);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload image."
      );
    } finally {
      setUploadingImg(false);
    }
  }

  async function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const items = Array.from(e.clipboardData.items);
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        await insertImageFile(file);
      }
    }
  }

  async function handlePdfUpload(file: File) {
    setUploadingPdf(true);
    setUploadError(null);
    try {
      const { storagePath, pdfUrl } = await uploadPdfFile(file);
      await onUpdatePaper(paper.id, {
        pdf_storage_path: storagePath,
        ...(pdfUrl ? { pdf_url: pdfUrl } : {}),
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload PDF."
      );
    } finally {
      setUploadingPdf(false);
    }
  }

  const viewerUrl = resolvePdfViewerUrl(paper);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden">
      {/* Top reader sub-bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Library</span>
          </button>
          <span className="text-zinc-300 dark:text-zinc-700">/</span>
          <h2 className="truncate text-sm font-semibold">{paper.title}</h2>
        </div>

        <div className="flex items-center gap-2">
          {/* Save indicator */}
          <span className="text-[11px] text-zinc-400">
            {saveState === "saving" && "Saving..."}
            {saveState === "dirty" && "Unsaved"}
            {saveState === "saved" && "Saved"}
          </span>

          {/* Status quick selector */}
          <select
            value={paper.status}
            onChange={(e) =>
              onUpdatePaper(paper.id, { status: e.target.value as PaperStatus })
            }
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium outline-none ${
              STATUS_META[paper.status].badgeClass
            }`}
          >
            <option value="to_read">To Read</option>
            <option value="reading">Reading</option>
            <option value="done">Done</option>
            <option value="key">Key Baseline</option>
          </select>

          {/* Desktop toggle PDF pane */}
          <button
            type="button"
            onClick={() => setShowPdf((v) => !v)}
            className="hidden items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:inline-flex"
            title={showPdf ? "Hide PDF pane" : "Show PDF pane"}
          >
            {showPdf ? (
              <PanelLeftClose className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            )}
            PDF
          </button>
        </div>
      </div>

      {/* Mobile pane switcher */}
      <div className="flex border-b border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("pdf")}
          className={`flex-1 rounded-lg py-1.5 text-xs font-medium ${
            mobilePane === "pdf"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
              : "text-zinc-500"
          }`}
        >
          PDF Reader
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("workspace")}
          className={`flex-1 rounded-lg py-1.5 text-xs font-medium ${
            mobilePane === "workspace"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
              : "text-zinc-500"
          }`}
        >
          Notes & Matrix
        </button>
      </div>

      {/* Main split container */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANE: PDF Viewer */}
        <section
          className={`${
            mobilePane === "pdf" ? "flex" : "hidden"
          } ${
            showPdf ? "lg:flex lg:w-1/2" : "lg:hidden"
          } min-h-0 w-full flex-col border-r border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950`}
        >
          <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
            <span className="flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-300">
              <FileText className="h-3.5 w-3.5" />
              PDF Document
            </span>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                {uploadingPdf ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3" />
                )}
                Upload PDF
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) handlePdfUpload(f);
                  }}
                />
              </label>
              {viewerUrl && (
                <a
                  href={viewerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          {uploadError && (
            <div className="flex items-center justify-between border-b border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              <span>{uploadError}</span>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="ml-2 font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {viewerUrl ? (
            <iframe
              key={viewerUrl}
              src={viewerUrl}
              title={paper.title}
              className="h-full w-full flex-1 bg-white"
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <FileText className="mb-3 h-10 w-10 text-zinc-300 dark:text-zinc-700" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No PDF attached yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-zinc-500">
                Upload a local PDF above, or add an arXiv ID / PDF URL in the Info
                tab to read side-by-side.
              </p>
            </div>
          )}
        </section>

        {/* RIGHT PANE: Notes, Matrix Fields, Info */}
        <section
          className={`${
            mobilePane === "workspace" ? "flex" : "hidden"
          } ${
            showPdf ? "lg:flex lg:w-1/2" : "lg:flex lg:w-full"
          } min-h-0 w-full flex-col bg-white dark:bg-zinc-900`}
        >
          {/* Right pane tab bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-3 py-1.5 dark:border-zinc-800">
            <div className="flex items-center gap-1">
              {(
                [
                  ["notes", "Notes (Markdown + LaTeX)"],
                  ["matrix", "Matrix Fields"],
                  ["info", "Info & BibTeX"],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRightTab(tab)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    rightTab === tab
                      ? "bg-zinc-900 text-white dark:bg-indigo-600"
                      : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {rightTab === "notes" && (
              <div className="flex items-center gap-1">
                <div className="flex rounded-lg border border-zinc-200 p-0.5 text-[11px] dark:border-zinc-700">
                  {(["write", "split", "preview"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setNoteMode(m)}
                      className={`rounded-md px-2 py-0.5 font-medium capitalize ${
                        noteMode === m
                          ? "bg-zinc-900 text-white dark:bg-zinc-700"
                          : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <label
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  title="Upload or paste image (Ctrl+V in editor also works!)"
                >
                  {uploadingImg ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">Img</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) insertImageFile(f);
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const next = notes.trim()
                      ? `${notes}\n\n${RESEARCH_NOTE_TEMPLATE}`
                      : RESEARCH_NOTE_TEMPLATE;
                    handleNotesChange(next);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  title="Insert research note template"
                >
                  <Sparkles className="h-3 w-3" />
                  <span className="hidden sm:inline">Template</span>
                </button>
              </div>
            )}
          </div>

          {/* NOTES TAB */}
          {rightTab === "notes" && (
            <div className="flex min-h-0 flex-1 overflow-hidden">
              {(noteMode === "write" || noteMode === "split") && (
                <div
                  className={`flex min-h-0 flex-col ${
                    noteMode === "split"
                      ? "w-1/2 border-r border-zinc-200 dark:border-zinc-800"
                      : "w-full"
                  }`}
                >
                  <textarea
                    ref={textareaRef}
                    value={notes}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    onPaste={handlePaste}
                    placeholder="Write Markdown notes here... Supports $inline$ and $$block$$ LaTeX math, GFM tables, and Ctrl+V pasted screenshots!"
                    className="h-full w-full flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed outline-none placeholder:text-zinc-400 sm:text-[13px]"
                  />
                </div>
              )}

              {(noteMode === "preview" || noteMode === "split") && (
                <div
                  className={`min-h-0 overflow-y-auto p-5 ${
                    noteMode === "split" ? "w-1/2" : "w-full"
                  }`}
                >
                  <MarkdownRenderer content={notes} />
                </div>
              )}
            </div>
          )}

          {/* MATRIX FIELDS TAB */}
          {rightTab === "matrix" && (
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              <div className="mb-4 flex items-center gap-2 text-xs text-zinc-500">
                <LayoutGrid className="h-4 w-4 text-indigo-500" />
                Fill these fields while reading — they automatically populate your
                Literature Review Matrix.
              </div>
              <div className="space-y-3.5">
                {columns.map((col) => (
                  <div key={col.key}>
                    <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {col.label}
                    </label>
                    <textarea
                      rows={2}
                      value={matrixFields[col.key] || ""}
                      onChange={(e) =>
                        handleMatrixCellChange(col.key, e.target.value)
                      }
                      placeholder={col.placeholder || `Enter ${col.label}...`}
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-relaxed outline-none focus:border-indigo-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-indigo-400"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* INFO & BIBTEX TAB */}
          {rightTab === "info" && (
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Tags
                </label>
                <TagInput
                  tags={paper.tags}
                  onChange={(nextTags) =>
                    onUpdatePaper(paper.id, { tags: nextTags })
                  }
                  suggestions={existingTags}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Title
                </label>
                <input
                  type="text"
                  defaultValue={paper.title}
                  onBlur={(e) =>
                    onUpdatePaper(paper.id, { title: e.target.value.trim() || paper.title })
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Authors
                  </label>
                  <input
                    type="text"
                    defaultValue={paper.authors}
                    onBlur={(e) =>
                      onUpdatePaper(paper.id, { authors: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-500">
                      Year
                    </label>
                    <input
                      type="number"
                      defaultValue={paper.year ?? ""}
                      onBlur={(e) =>
                        onUpdatePaper(paper.id, {
                          year: e.target.value ? parseInt(e.target.value, 10) : null,
                        })
                      }
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-500">
                      Venue
                    </label>
                    <input
                      type="text"
                      defaultValue={paper.venue}
                      onBlur={(e) =>
                        onUpdatePaper(paper.id, { venue: e.target.value })
                      }
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    arXiv ID
                  </label>
                  <input
                    type="text"
                    defaultValue={paper.arxiv_id}
                    onBlur={(e) =>
                      onUpdatePaper(paper.id, { arxiv_id: e.target.value.trim() })
                    }
                    placeholder="2206.14718"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    PDF URL
                  </label>
                  <input
                    type="url"
                    defaultValue={paper.pdf_url}
                    onBlur={(e) =>
                      onUpdatePaper(paper.id, { pdf_url: e.target.value.trim() })
                    }
                    placeholder="https://arxiv.org/pdf/..."
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Abstract
                </label>
                <textarea
                  rows={4}
                  defaultValue={paper.abstract}
                  onBlur={(e) =>
                    onUpdatePaper(paper.id, { abstract: e.target.value })
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-relaxed outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-500">
                    BibTeX
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(paper.bibtex || "");
                      setCopiedBib(true);
                      setTimeout(() => setCopiedBib(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {copiedBib ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy BibTeX
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={6}
                  defaultValue={paper.bibtex}
                  onBlur={(e) =>
                    onUpdatePaper(paper.id, { bibtex: e.target.value })
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[11px] outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
