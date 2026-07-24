import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { roomId, nickname, userId } = body;

    const existing = await db.roomMember.findUnique({
      where: { userId_roomId: { userId, roomId } },
    });

    if (existing) {
      return NextResponse.json(existing);
    }

    const member = await db.roomMember.create({
      data: {
        roomId,
        userId,
        nickname: nickname || "Anonymous",
      },
    });

    return NextResponse.json(member);
  } catch (error) {
    return NextResponse.json({ error: "Failed to join room" }, { status: 500 });
  }
}
