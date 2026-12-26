export interface ParsedBibEntry {
  key: string;
  title: string;
  authors: string;
  year: number | null;
  venue: string;
  arxiv_id: string;
  doi: string;
  url: string;
  pdf_url: string;
  abstract: string;
  bibtex: string;
}

function cleanBibValue(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/^[\s{"']+|[\s}"',]+$/g, "")
    .replace(/[{}]/g, "")
    .trim();
}

function extractArxivFromText(text: string): string {
  const m = text.match(
    /(?:arxiv\.org\/(?:abs|pdf)\/|arXiv:)?(\d{4}\.\d{4,5}|[a-z\-]+\/\d{7})(?:v\d+)?/i
  );
  return m ? m[1] : "";
}

/**
 * Lightweight, brace-aware BibTeX parser supporting @article, @inproceedings, @misc, etc.
 */
export function parseBibtexEntries(source: string): ParsedBibEntry[] {
  const entries: ParsedBibEntry[] = [];
  const text = source.trim();
  if (!text) return entries;

  let idx = 0;
  while (idx < text.length) {
    const atPos = text.indexOf("@", idx);
    if (atPos === -1) break;

    const openBrace = text.indexOf("{", atPos);
    if (openBrace === -1) break;

    const entryType = text.slice(atPos + 1, openBrace).trim().toLowerCase();
    if (entryType === "comment" || entryType === "preamble" || entryType === "string") {
      // Skip block
      let depth = 1;
      let p = openBrace + 1;
      while (p < text.length && depth > 0) {
        if (text[p] === "{") depth++;
        else if (text[p] === "}") depth--;
        p++;
      }
      idx = p;
      continue;
    }

    // Walk matching closing brace
    let depth = 1;
    let p = openBrace + 1;
    while (p < text.length && depth > 0) {
      if (text[p] === "{") depth++;
      else if (text[p] === "}") depth--;
      p++;
    }

    const rawEntry = text.slice(atPos, p).trim();
    const inner = text.slice(openBrace + 1, p - 1);
    idx = p;

    const firstComma = inner.indexOf(",");
    if (firstComma === -1) continue;

    const key = inner.slice(0, firstComma).trim();
    const body = inner.slice(firstComma + 1);

    // Parse key = value fields respecting nested braces and quotes
    const fields: Record<string, string> = {};
    let i = 0;
    while (i < body.length) {
      // Skip whitespace & commas
      while (i < body.length && /[\s,]/.test(body[i])) i++;
      if (i >= body.length) break;

      const nameStart = i;
      while (i < body.length && /[a-zA-Z0-9_\-]/.test(body[i])) i++;
      const fieldName = body.slice(nameStart, i).toLowerCase();

      while (i < body.length && /\s/.test(body[i])) i++;
      if (body[i] !== "=") {
        // Advance past unexpected token
        while (i < body.length && body[i] !== ",") i++;
        continue;
      }
      i++; // skip '='
      while (i < body.length && /\s/.test(body[i])) i++;

      let val = "";
      if (body[i] === "{") {
        let d = 1;
        const start = i + 1;
        i++;
        while (i < body.length && d > 0) {
          if (body[i] === "{") d++;
          else if (body[i] === "}") d--;
          i++;
        }
        val = body.slice(start, i - 1);
      } else if (body[i] === '"') {
        const start = i + 1;
        i++;
        while (i < body.length && !(body[i] === '"' && body[i - 1] !== "\\")) {
          i++;
        }
        val = body.slice(start, i);
        i++;
      } else {
        const start = i;
        while (i < body.length && body[i] !== "," && body[i] !== "\n") i++;
        val = body.slice(start, i);
      }

      if (fieldName) {
        fields[fieldName] = cleanBibValue(val);
      }
    }

    const title = fields.title || "";
    if (!title) continue;

    const authors = (fields.author || "")
      .split(/\s+and\s+/i)
      .map((a) => a.trim())
      .filter(Boolean)
      .join(", ");
    const yearMatch = (fields.year || "").match(/\d{4}/);
    const year = yearMatch ? parseInt(yearMatch[0], 10) : null;
    const venue =
      fields.booktitle || fields.journal || fields.publisher || (fields.eprint ? "arXiv" : "");
    const doi = fields.doi || "";
    const arxiv_id =
      (fields.eprint ? extractArxivFromText(fields.eprint) : "") ||
      (fields.url ? extractArxivFromText(fields.url) : "") ||
      (fields.journal ? extractArxivFromText(fields.journal) : "");
    const url =
      fields.url ||
      (arxiv_id ? `https://arxiv.org/abs/${arxiv_id}` : doi ? `https://doi.org/${doi}` : "");
    const pdf_url = arxiv_id ? `https://arxiv.org/pdf/${arxiv_id}.pdf` : "";

    entries.push({
      key,
      title,
      authors,
      year,
      venue,
      arxiv_id,
      doi,
      url,
      pdf_url,
      abstract: fields.abstract || "",
      bibtex: rawEntry,
    });
  }

  return entries;
}

/**
 * Extracts unique arXiv IDs / URLs / DOIs from multi-line pasted text.
 */
export function extractBatchIdentifiers(raw: string): string[] {
  const lines = raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];

  for (const line of lines) {
    // Allow pasting lines that have extra text around a URL or arXiv ID
    const arxivUrl = line.match(
      /https?:\/\/arxiv\.org\/(?:abs|pdf|html)\/[^\s)]+/i
    );
    const arxivBare = line.match(
      /(?:^|\s)(?:arXiv:)?(\d{4}\.\d{4,5}|[a-z\-]+\/\d{7})(?:v\d+)?(?=$|\s)/i
    );
    const doiMatch = line.match(/(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)/i);

    const token = arxivUrl
      ? arxivUrl[0]
      : arxivBare
      ? arxivBare[1]
      : doiMatch
      ? doiMatch[1].replace(/[.)]+$/, "")
      : line;

    const norm = token.toLowerCase();
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(token);
    }
  }
  return out;
}
