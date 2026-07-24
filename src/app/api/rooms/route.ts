import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, nickname, userId } = body;

    const room = await db.room.create({
      data: {
        name: name || "New Room",
        accessKey: uuidv4().replace(/-/g, "").slice(0, 12),
        ownerId: userId || null,
        members: {
          create: {
            userId: userId || "anonymous-" + uuidv4(),
            nickname: nickname || "Anonymous",
            isMod: true,
          },
        },
        permissions: {
          create: {},
        },
      },
      include: { members: true },
    });

    return NextResponse.json(room);
  } catch (error) {
    console.error("Error creating room:", error);
    return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const rooms = await db.room.findMany({
      include: { members: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return NextResponse.json(rooms);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch rooms" }, { status: 500 });
  }
}
