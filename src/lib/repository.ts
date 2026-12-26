import { getSupabaseBrowserClient, isSupabaseConfigured } from "./supabase/client";
import {
  DEFAULT_MATRIX_COLUMNS,
  SAMPLE_PAPERS,
  type MatrixColumn,
  type NewPaperInput,
  type Paper,
} from "@/types/paper";

const LOCAL_PAPERS_KEY = "paperhub_papers_v1";
const LOCAL_COLUMNS_KEY = "paperhub_columns_v1";

function readLocalPapers(): Paper[] {
  if (typeof window === "undefined") return SAMPLE_PAPERS;
  const raw = window.localStorage.getItem(LOCAL_PAPERS_KEY);
  if (!raw) {
    window.localStorage.setItem(LOCAL_PAPERS_KEY, JSON.stringify(SAMPLE_PAPERS));
    return SAMPLE_PAPERS;
  }
  try {
    return JSON.parse(raw) as Paper[];
  } catch {
    return SAMPLE_PAPERS;
  }
}

function writeLocalPapers(papers: Paper[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_PAPERS_KEY, JSON.stringify(papers));
}

function readLocalColumns(): MatrixColumn[] {
  if (typeof window === "undefined") return DEFAULT_MATRIX_COLUMNS;
  const raw = window.localStorage.getItem(LOCAL_COLUMNS_KEY);
  if (!raw) return DEFAULT_MATRIX_COLUMNS;
  try {
    const parsed = JSON.parse(raw) as MatrixColumn[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_MATRIX_COLUMNS;
  } catch {
    return DEFAULT_MATRIX_COLUMNS;
  }
}

function writeLocalColumns(columns: MatrixColumn[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_COLUMNS_KEY, JSON.stringify(columns));
}

export async function fetchPapers(): Promise<Paper[]> {
  if (!isSupabaseConfigured()) {
    return readLocalPapers().sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  }
  const supabase = getSupabaseBrowserClient()!;
  const { data, error } = await supabase
    .from("papers")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Paper[];
}

export async function createPaper(input: NewPaperInput): Promise<Paper> {
  if (!isSupabaseConfigured()) {
    const now = new Date().toISOString();
    const created: Paper = {
      ...input,
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
    };
    const existing = readLocalPapers();
    writeLocalPapers([created, ...existing]);
    return created;
  }
  const supabase = getSupabaseBrowserClient()!;
  const { data, error } = await supabase
    .from("papers")
    .insert(input)
    .select("*")
    .single();
  if (error) throw error;
  return data as Paper;
}

export async function updatePaper(
  id: string,
  patch: Partial<Omit<Paper, "id" | "created_at">>
): Promise<Paper> {
  if (!isSupabaseConfigured()) {
    const existing = readLocalPapers();
    const now = new Date().toISOString();
    let updatedPaper: Paper | null = null;
    const next = existing.map((p) => {
      if (p.id !== id) return p;
      updatedPaper = { ...p, ...patch, updated_at: now };
      return updatedPaper;
    });
    if (!updatedPaper) throw new Error("Paper not found");
    writeLocalPapers(next);
    return updatedPaper;
  }
  const supabase = getSupabaseBrowserClient()!;
  const { data, error } = await supabase
    .from("papers")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Paper;
}

export async function deletePaper(paper: Paper): Promise<void> {
  if (!isSupabaseConfigured()) {
    const existing = readLocalPapers();
    writeLocalPapers(existing.filter((p) => p.id !== paper.id));
    return;
  }
  const supabase = getSupabaseBrowserClient()!;
  if (paper.pdf_storage_path) {
    await supabase.storage.from("paper-pdfs").remove([paper.pdf_storage_path]);
  }
  const { error } = await supabase.from("papers").delete().eq("id", paper.id);
  if (error) throw error;
}

export async function fetchMatrixColumns(): Promise<MatrixColumn[]> {
  if (!isSupabaseConfigured()) {
    return readLocalColumns();
  }
  const supabase = getSupabaseBrowserClient()!;
  const { data, error } = await supabase
    .from("workspace_settings")
    .select("matrix_columns")
    .maybeSingle();
  if (error) throw error;
  const cols = data?.matrix_columns as MatrixColumn[] | undefined;
  return Array.isArray(cols) && cols.length > 0 ? cols : DEFAULT_MATRIX_COLUMNS;
}

export async function saveMatrixColumns(
  columns: MatrixColumn[]
): Promise<MatrixColumn[]> {
  if (!isSupabaseConfigured()) {
    writeLocalColumns(columns);
    return columns;
  }
  const supabase = getSupabaseBrowserClient()!;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("workspace_settings").upsert({
    user_id: user.id,
    matrix_columns: columns,
  });
  if (error) throw error;
  return columns;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
}

export async function uploadPdfFile(
  file: File
): Promise<{ storagePath: string; pdfUrl: string }> {
  if (!isSupabaseConfigured()) {
    const objectUrl = URL.createObjectURL(file);
    return { storagePath: "", pdfUrl: objectUrl };
  }
  const supabase = getSupabaseBrowserClient()!;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const path = `${user.id}/${Date.now()}_${sanitizeFileName(file.name)}`;
  const { error } = await supabase.storage
    .from("paper-pdfs")
    .upload(path, file, { contentType: "application/pdf", upsert: true });
  if (error) {
    throw new Error(`PDF upload failed: ${error.message}`);
  }
  return { storagePath: path, pdfUrl: "" };
}

export async function uploadNoteImage(file: File): Promise<string> {
  if (!isSupabaseConfigured()) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  const supabase = getSupabaseBrowserClient()!;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const ext = file.type.split("/")[1] || "png";
  const path = `${user.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from("note-images")
    .upload(path, file, { contentType: file.type, upsert: true });
  if (error) {
    throw new Error(`Image upload failed: ${error.message}`);
  }
  return `/api/storage?bucket=note-images&path=${encodeURIComponent(path)}`;
}

export function resolvePdfViewerUrl(paper: Paper): string | null {
  if (paper.pdf_storage_path) {
    return `/api/storage?bucket=paper-pdfs&path=${encodeURIComponent(
      paper.pdf_storage_path
    )}`;
  }
  if (paper.pdf_url) {
    if (paper.pdf_url.startsWith("blob:") || paper.pdf_url.startsWith("/api/")) {
      return paper.pdf_url;
    }
    return `/api/pdf?url=${encodeURIComponent(paper.pdf_url)}`;
  }
  if (paper.arxiv_id) {
    const cleanId = paper.arxiv_id.replace(/^arXiv:/i, "").trim();
    return `/api/pdf?url=${encodeURIComponent(`https://arxiv.org/pdf/${cleanId}.pdf`)}`;
  }
  return null;
}
