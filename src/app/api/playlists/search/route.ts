import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q");

    if (!query) {
      return NextResponse.json({ items: [] });
    }

    const playlists = await db.playlist.findMany({
      where: {
        videos: {
          some: {
            title: { contains: query },
          },
        },
      },
      include: { videos: true },
      take: 10,
    });

    return NextResponse.json(playlists);
  } catch (error) {
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
