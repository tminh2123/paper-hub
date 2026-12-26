import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_PDF_HOSTS = new Set([
  "arxiv.org",
  "export.arxiv.org",
  "openreview.net",
  "aclanthology.org",
  "proceedings.mlr.press",
  "openaccess.thecvf.com",
  "proceedings.neurips.cc",
  "papers.nips.cc",
  "pmc.ncbi.nlm.nih.gov",
  "www.biorxiv.org",
  "www.medrxiv.org",
  "biorxiv.org",
  "medrxiv.org",
]);

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return NextResponse.json({ error: "Unsupported protocol" }, { status: 400 });
  }

  if (!ALLOWED_PDF_HOSTS.has(target.hostname.toLowerCase())) {
    return NextResponse.json(
      { error: `Host ${target.hostname} is not on the academic PDF allowlist.` },
      { status: 403 }
    );
  }

  try {
    const upstream = await fetch(target.toString(), {
      headers: { "User-Agent": "PaperHub-PDF-Viewer/1.0" },
      redirect: "follow",
    });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `Failed to fetch PDF (${upstream.status})` },
        { status: upstream.status }
      );
    }

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "PDF proxy error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
