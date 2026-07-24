import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q");

  if (!query) {
    return NextResponse.json({ items: [] });
  }

  try {
    const body = {
      context: {
        client: {
          clientName: "WEB",
          clientVersion: "2.20240101.00.00",
          hl: "en",
          gl: "US",
        },
      },
      query,
    };

    const res = await fetch(
      "https://www.youtube.com/youtubei/v1/search?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        body: JSON.stringify(body),
      }
    );

    const data = await res.json();

    const items: any[] = [];
    const contents =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];

    for (const content of contents) {
      const video = content.videoRenderer;
      if (!video) continue;

      items.push({
        id: { videoId: video.videoId },
        snippet: {
          title: video.title?.runs?.[0]?.text || "",
          channelTitle: video.ownerText?.runs?.[0]?.text || "",
          thumbnails: {
            default: {
              url:
                video.thumbnail?.thumbnails?.[0]?.url || "",
            },
            medium: {
              url:
                video.thumbnail?.thumbnails?.[video.thumbnail.thumbnails.length - 1]
                  ?.url || "",
            },
          },
          duration: video.lengthText?.simpleText || "",
        },
      });
    }

    return NextResponse.json({ items });
  } catch (error) {
    console.error("YouTube search failed:", error);
    return NextResponse.json({ items: [] });
  }
}
