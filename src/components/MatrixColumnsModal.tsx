"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { DEFAULT_MATRIX_COLUMNS, type MatrixColumn } from "@/types/paper";

interface MatrixColumnsModalProps {
  open: boolean;
  columns: MatrixColumn[];
  onClose: () => void;
  onSave: (columns: MatrixColumn[]) => Promise<void>;
}

export function MatrixColumnsModal({
  open,
  columns,
  onClose,
  onSave,
}: MatrixColumnsModalProps) {
  const [draft, setDraft] = useState<MatrixColumn[]>(columns);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  function addColumn() {
    const label = newLabel.trim();
    if (!label) return;
    const baseKey = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || `col_${Date.now()}`;
    const key = draft.some((c) => c.key === baseKey)
      ? `${baseKey}_${draft.length + 1}`
      : baseKey;
    setDraft([...draft, { key, label, placeholder: `Enter ${label}...` }]);
    setNewLabel("");
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= draft.length) return;
    const copy = [...draft];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setDraft(copy);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold">Customize Matrix Columns</h2>
            <p className="text-xs text-zinc-500">
              Add, rename, or reorder columns for your Literature Review Matrix.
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

        <div className="flex-1 space-y-2 overflow-y-auto p-5">
          {draft.map((col, idx) => (
            <div
              key={col.key}
              className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <input
                type="text"
                value={col.label}
                onChange={(e) => {
                  const next = [...draft];
                  next[idx] = { ...col, label: e.target.value };
                  setDraft(next);
                }}
                className="flex-1 bg-transparent text-xs font-medium outline-none"
              />
              <button
                type="button"
                onClick={() => move(idx, -1)}
                disabled={idx === 0}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-200 disabled:opacity-30 dark:hover:bg-zinc-800"
                title="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => move(idx, 1)}
                disabled={idx === draft.length - 1}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-200 disabled:opacity-30 dark:hover:bg-zinc-800"
                title="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDraft(draft.filter((_, i) => i !== idx))}
                className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                title="Remove column"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addColumn();
                }
              }}
              placeholder="New column name (e.g., HD95, Params, Code)..."
              className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
            />
            <button
              type="button"
              onClick={addColumn}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_MATRIX_COLUMNS)}
            className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || draft.length === 0}
              onClick={handleSave}
              className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              {saving ? "Saving..." : "Save Columns"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
