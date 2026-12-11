import { NextResponse } from "next/server";
import { read, db, DEFAULT_SETTINGS } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const { settings } = await read();
  return NextResponse.json(settings);
}

export async function PUT(req) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json();
  const { settings } = await read();
  const next = {
    ...DEFAULT_SETTINGS,
    ...settings,
    isOpen: Boolean(b.isOpen),
    closedMessage: String(b.closedMessage ?? settings.closedMessage).trim(),
    deliveryEnabled: Boolean(b.deliveryEnabled),
    deliveryFee: Math.max(0, Number(b.deliveryFee) || 0),
    prepMinutes: Math.max(5, Math.min(180, Number(b.prepMinutes) || 25)),
    hours: String(b.hours ?? settings.hours).trim(),
    address: String(b.address ?? settings.address).trim(),
    phone: String(b.phone ?? settings.phone).trim(),
    banner: String(b.banner ?? "").trim(),
  };
  const { error } = await db.settingsSave(next);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(next);
}
