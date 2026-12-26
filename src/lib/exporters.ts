import type { MatrixColumn, Paper } from "@/types/paper";

function escapeCsv(value: string): string {
  const clean = value.replace(/\r?\n/g, " ");
  if (/[",]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

function escapeMd(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function escapeLatex(value: string): string {
  return value
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}")
    .replace(/\r?\n/g, " ");
}

export function exportMatrixMarkdown(
  papers: Paper[],
  columns: MatrixColumn[]
): string {
  const headers = ["Paper", "Year", "Venue", ...columns.map((c) => c.label)];
  const sep = headers.map(() => "---");
  const rows = papers.map((p) => [
    escapeMd(p.title),
    p.year ? String(p.year) : "",
    escapeMd(p.venue),
    ...columns.map((c) => escapeMd(p.matrix_fields?.[c.key] ?? "")),
  ]);
  return [
    `| ${headers.join(" | ")} |`,
    `| ${sep.join(" | ")} |`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");
}

export function exportMatrixCsv(papers: Paper[], columns: MatrixColumn[]): string {
  const headers = ["Title", "Authors", "Year", "Venue", "Tags", ...columns.map((c) => c.label)];
  const rows = papers.map((p) => [
    p.title,
    p.authors,
    p.year ? String(p.year) : "",
    p.venue,
    p.tags.join("; "),
    ...columns.map((c) => p.matrix_fields?.[c.key] ?? ""),
  ]);
  return [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) => r.map(escapeCsv).join(",")),
  ].join("\n");
}

export function exportMatrixLatex(papers: Paper[], columns: MatrixColumn[]): string {
  const colSpec = `l c ${columns.map(() => "p{2.8cm}").join(" ")}`;
  const headerCells = [
    "\\textbf{Paper}",
    "\\textbf{Year}",
    ...columns.map((c) => `\\textbf{${escapeLatex(c.label)}}`),
  ].join(" & ");

  const bodyRows = papers.map((p) => {
    const shortTitle = p.title.length > 48 ? `${p.title.slice(0, 45)}...` : p.title;
    const cells = [
      escapeLatex(shortTitle),
      p.year ? String(p.year) : "--",
      ...columns.map((c) => escapeLatex(p.matrix_fields?.[c.key] ?? "--")),
    ];
    return `    ${cells.join(" & ")} \\\\`;
  });

  return [
    "\\begin{table*}[t]",
    "  \\centering",
    "  \\small",
    "  \\caption{Literature Review Matrix.}",
    "  \\label{tab:lit-matrix}",
    `  \\begin{tabular}{${colSpec}}`,
    "    \\toprule",
    `    ${headerCells} \\\\`,
    "    \\midrule",
    ...bodyRows,
    "    \\bottomrule",
    "  \\end{tabular}",
    "\\end{table*}",
  ].join("\n");
}

export function exportAllBibtex(papers: Paper[]): string {
  return papers
    .map((p) => {
      if (p.bibtex?.trim()) return p.bibtex.trim();
      const firstAuthor = (p.authors.split(",")[0] || "author")
        .trim()
        .split(/\s+/)
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z]/g, "") || "ref";
      const key = `${firstAuthor}${p.year || "nd"}`;
      return `@article{${key},\n  title={${p.title}},\n  author={${p.authors}},\n  year={${p.year || ""}},\n  journal={${p.venue || "arXiv"}}\n}`;
    })
    .join("\n\n");
}

export function exportAllNotesMarkdown(
  papers: Paper[],
  columns: MatrixColumn[]
): string {
  const matrix = exportMatrixMarkdown(papers, columns);
  const sections = papers.map((p) => {
    const meta = [
      `- **Authors:** ${p.authors || "N/A"}`,
      `- **Year / Venue:** ${p.year || "N/A"} ${p.venue ? `(${p.venue})` : ""}`,
      `- **Tags:** ${p.tags.length ? p.tags.map((t) => `\`${t}\``).join(", ") : "None"}`,
      p.url ? `- **Link:** ${p.url}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    return `---\n\n# ${p.title}\n\n${meta}\n\n${p.notes_md || "_No notes yet._"}\n`;
  });

  return `# PaperHub Export\n\n## Literature Review Matrix\n\n${matrix}\n\n${sections.join("\n")}`;
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
