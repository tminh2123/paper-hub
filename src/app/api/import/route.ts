import { NextResponse } from "next/server";

function extractArxivId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(
    /arxiv\.org\/(?:abs|pdf|html)\/([a-z\-]+\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?/i
  );
  if (urlMatch) return urlMatch[1];

  const bareMatch = trimmed.match(/^(?:arXiv:)?(\d{4}\.\d{4,5}|[a-z\-]+\/\d{7})(?:v\d+)?$/i);
  if (bareMatch) return bareMatch[1];

  return null;
}

function extractDoi(input: string): string | null {
  const trimmed = input.trim();
  const match = trimmed.match(/(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)/i);
  return match ? match[1].replace(/[.)]+$/, "") : null;
}

function decodeXml(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function buildBibtex({
  title,
  authors,
  year,
  venue,
  arxivId,
  doi,
}: {
  title: string;
  authors: string;
  year: number | null;
  venue: string;
  arxivId: string;
  doi: string;
}) {
  const firstAuthorLast =
    (authors.split(",")[0] || "paper")
      .trim()
      .split(/\s+/)
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z]/g, "") || "paper";
  const firstWord =
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .find((w) => w.length > 3) || "work";
  const citeKey = `${firstAuthorLast}${year ?? "nd"}${firstWord}`;

  const lines = [
    `@article{${citeKey},`,
    `  title={${title}},`,
    `  author={${authors.split(",").map((a) => a.trim()).join(" and ")}},`,
  ];
  if (year) lines.push(`  year={${year}},`);
  if (venue) lines.push(`  journal={${venue}},`);
  if (arxivId) lines.push(`  eprint={${arxivId}},`);
  if (doi) lines.push(`  doi={${doi}},`);
  lines.push("}");
  return lines.join("\n");
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { query?: string };
    const query = (body.query || "").trim();
    if (!query) {
      return NextResponse.json(
        { error: "Please enter an arXiv URL, arXiv ID, or DOI." },
        { status: 400 }
      );
    }

    const arxivId = extractArxivId(query);
    if (arxivId) {
      const res = await fetch(
        `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`,
        { headers: { "User-Agent": "PaperHub/1.0" }, cache: "no-store" }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: `arXiv API returned ${res.status}` },
          { status: 502 }
        );
      }
      const xml = await res.text();
      const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/);
      if (!entryMatch) {
        return NextResponse.json(
          { error: "Paper not found on arXiv." },
          { status: 404 }
        );
      }
      const entry = entryMatch[1];
      const title = decodeXml(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "");
      const abstract = decodeXml(
        entry.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] || ""
      );
      const published = entry.match(/<published>(\d{4})/)?.[1];
      const year = published ? parseInt(published, 10) : null;
      const authorMatches = Array.from(
        entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)
      );
      const authors = authorMatches.map((m) => decodeXml(m[1])).join(", ");
      const journalRef = decodeXml(
        entry.match(/<arxiv:journal_ref[^>]*>([\s\S]*?)<\/arxiv:journal_ref>/)?.[1] || ""
      );
      const doi = decodeXml(
        entry.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/)?.[1] || ""
      );
      const categoryMatches = Array.from(
        entry.matchAll(/<category[^>]*term="([^"]+)"/g)
      ).map((m) => m[1]);

      const venue = journalRef || "arXiv";
      const url = `https://arxiv.org/abs/${arxivId}`;
      const pdf_url = `https://arxiv.org/pdf/${arxivId}.pdf`;
      const bibtex = buildBibtex({
        title,
        authors,
        year,
        venue,
        arxivId,
        doi,
      });

      return NextResponse.json({
        title,
        authors,
        year,
        venue,
        arxiv_id: arxivId,
        doi,
        url,
        pdf_url,
        abstract,
        bibtex,
        suggested_tags: categoryMatches.slice(0, 3),
      });
    }

    const doi = extractDoi(query);
    if (doi) {
      const res = await fetch(
        `https://api.crossref.org/works/${encodeURIComponent(doi)}`,
        { headers: { "User-Agent": "PaperHub/1.0" }, cache: "no-store" }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: `Crossref API returned ${res.status}` },
          { status: 502 }
        );
      }
      const json = await res.json();
      const item = json.message;
      const title = Array.isArray(item.title) ? item.title[0] : "";
      const authors = Array.isArray(item.author)
        ? item.author
            .map((a: { given?: string; family?: string }) =>
              [a.given, a.family].filter(Boolean).join(" ")
            )
            .join(", ")
        : "";
      const year =
        item.published?.["date-parts"]?.[0]?.[0] ||
        item.created?.["date-parts"]?.[0]?.[0] ||
        null;
      const venue = Array.isArray(item["container-title"])
        ? item["container-title"][0] || ""
        : "";
      const abstract = typeof item.abstract === "string"
        ? item.abstract.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        : "";
      const url = item.URL || `https://doi.org/${doi}`;
      const bibtex = buildBibtex({
        title,
        authors,
        year,
        venue,
        arxivId: "",
        doi,
      });

      return NextResponse.json({
        title,
        authors,
        year,
        venue,
        arxiv_id: "",
        doi,
        url,
        pdf_url: "",
        abstract,
        bibtex,
        suggested_tags: [],
      });
    }

    return NextResponse.json(
      {
        error:
          "Could not recognize an arXiv ID/URL or DOI. Example: 2206.14718 or https://arxiv.org/abs/2206.14718",
      },
      { status: 400 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to import paper";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
