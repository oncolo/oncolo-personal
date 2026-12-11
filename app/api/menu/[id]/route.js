import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export async function PUT(req, { params }) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json();
  const patch = {
    name: (b.name || "").trim(),
    desc: (b.desc || "").trim(),
    price: Math.max(0, Number(b.price) || 0),
    cat: (b.cat || "Main Dishes").trim(),
    available: b.available !== false,
    featured: Boolean(b.featured),
    image: b.image?.trim() || "/images/bg-1.jpg",
  };
  const { error } = await db.menuUpdate(params.id, patch);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, { params }) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { error } = await db.menuDelete(params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
