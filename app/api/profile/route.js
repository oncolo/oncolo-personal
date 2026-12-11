import { NextResponse } from "next/server";
import crypto from "crypto";
import { read, db } from "@/lib/db";
import { getAdmin, hashPassword, sign, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const session = await getAdmin(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { admin } = await read();
  return NextResponse.json({
    username: admin.username || session.username,
    displayName: admin.displayName || "Admin",
    role: admin.role || "Store Manager",
    avatar: admin.avatar || "/images/logo/logo-tight.png",
  });
}

export async function PUT(req) {
  const session = await getAdmin(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { admin } = await read();

  if (body?.action === "password") {
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");
    const envPass = process.env.ADMIN_PASSWORD || "admin123";
    const currentOk = admin.passwordHash
      ? verifyPassword(currentPassword, admin.passwordHash)
      : crypto.timingSafeEqual(Buffer.from(currentPassword), Buffer.from(envPass));
    if (!currentOk) return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
    if (newPassword.length < 4) return NextResponse.json({ error: "New password must be at least 4 characters" }, { status: 400 });
    if (newPassword !== confirmPassword) return NextResponse.json({ error: "New passwords do not match" }, { status: 400 });
    await db.adminSave({ ...admin, passwordHash: hashPassword(newPassword) });
    return NextResponse.json({ ok: true, message: "Password updated successfully" });
  }

  const next = {
    ...admin,
    username: String(body?.username ?? admin.username).trim() || admin.username,
    displayName: String(body?.displayName ?? admin.displayName).trim() || "Admin",
    role: String(body?.role ?? admin.role).trim() || "Store Manager",
    avatar: String(body?.avatar ?? admin.avatar).trim() || "/images/logo/logo-tight.png",
  };
  await db.adminSave(next);

  const res = NextResponse.json({
    username: next.username,
    displayName: next.displayName,
    role: next.role,
    avatar: next.avatar,
  });
  if (next.username !== session.username) {
    res.cookies.set("adm", sign(next.username), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 604800 });
  }
  return res;
}
