import { NextResponse } from "next/server";
import crypto from "crypto";
import { read } from "@/lib/db";
import { sign, verifyPassword } from "@/lib/auth";

const safeEq = (a, b) => {
  try {
    const ba = Buffer.from(String(a)), bb = Buffer.from(String(b));
    return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
  } catch { return false; }
};

export const dynamic = "force-dynamic";

export async function POST(req) {
  const body = await req.json();
  const username = String(body?.username ?? "").trim();
  const password = String(body?.password ?? "");

  const db = await read();
  const expectedUser = (db.admin.username || process.env.ADMIN_USERNAME || "admin").trim();
  const envPass = process.env.ADMIN_PASSWORD || "admin123";

  const userOk = safeEq(username, expectedUser);
  const passOk = db.admin.passwordHash
    ? verifyPassword(password, db.admin.passwordHash)
    : safeEq(password, envPass);

  if (!userOk || !passOk) {
    return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, username: expectedUser });
  res.cookies.set("adm", sign(expectedUser), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 604800,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("adm");
  return res;
}
