import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";
import { createSession } from "@/lib/auth";

export async function POST(req: Request) {
  const { email, password } = await req.json();
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required." }, { status: 400 });
  }
  const rows = await query<{ id: number; email: string; name: string; password_hash: string }>(
    "SELECT id, email, name, password_hash FROM users WHERE email=$1",
    [String(email).toLowerCase()]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }
  await createSession({ user_id: user.id, email: user.email, name: user.name });
  return NextResponse.json({ ok: true });
}
