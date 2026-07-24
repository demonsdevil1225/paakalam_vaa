import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const targetUrl = body.url;

    if (!targetUrl) {
      return NextResponse.json({ error: "URL required" }, { status: 400 });
    }

    const isDirectVideo =
      targetUrl.endsWith(".mp4") ||
      targetUrl.endsWith(".webm") ||
      targetUrl.endsWith(".m3u8") ||
      targetUrl.endsWith(".m4v") ||
      targetUrl.includes(".mp4?") ||
      targetUrl.includes(".webm?") ||
      targetUrl.includes(".m3u8?");

    if (isDirectVideo) {
      return NextResponse.json({
        title: "Direct Video",
        videoUrls: [targetUrl],
        success: true,
      });
    }

    const res = await fetch(targetUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
      },
      redirect: "follow",
    });

    const html = await res.text();
    const videoUrls: string[] = [];
    const seen = new Set<string>();

    const addUrl = (u: string) => {
      try {
        const parsed = new URL(u, targetUrl);
        const full = parsed.href;
        if (
          !seen.has(full) &&
          !full.includes("googleads") &&
          !full.includes("analytics") &&
          !full.endsWith(".js") &&
          !full.endsWith(".css") &&
          !full.includes(".gif?")
        ) {
          seen.add(full);
          videoUrls.push(full);
        }
      } catch {}
    };

    const patterns = [
      /(?:file|src|source|url|video_?url|data-src|data-url|streamUrl|downloadUrl|hlsUrl|dashUrl|progressiveUrl)\s*[:=]\s*["']((?:https?:)?\/\/[^"'\s]+?\.(?:mp4|webm|m3u8|m4v)[^"'\s]*?)/gi,
    ];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(html)) !== null) {
        if (match[1]) addUrl(match[1]);
      }
    }

    const allUrlPattern = /(?:https?:)?\/\/[^"'\s<>]+?\.(?:mp4|webm|m3u8|m4v)(?:\?[^"'\s<>]*)?/gi;
    let match;
    while ((match = allUrlPattern.exec(html)) !== null) {
      addUrl(match[0]);
    }

    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    let title = titleMatch ? titleMatch[1].trim() : "Unknown Video";
    title = title.replace(/\s*[-|].*$/, "").trim();

    const ogTitle = html.match(
      /<meta\s+(?:property|name)=["']og:title["']\s+content=["']([^"']+)["']/i
    );
    if (ogTitle && videoUrls.length > 0) title = ogTitle[1];

    return NextResponse.json({
      title,
      videoUrls: videoUrls.slice(0, 10),
      success: videoUrls.length > 0,
    });
  } catch (error) {
    console.error("Error extracting video:", error);
    return NextResponse.json(
      { error: "Failed to extract video", videoUrls: [], success: false },
      { status: 500 }
    );
  }
}
