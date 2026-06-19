import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createLiveKitToken } from "@/lib/livekit";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { token, room } = await createLiveKitToken(session);
  return NextResponse.json({
    token,
    room,
    url: process.env.NEXT_PUBLIC_LIVEKIT_URL,
  });
}
