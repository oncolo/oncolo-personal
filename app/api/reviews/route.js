import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

// GET /api/reviews?menu_id=x  (public) or GET /api/reviews?all=1 (admin)
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const menu_id = searchParams.get("menu_id");
  const all = searchParams.get("all");
  if (all) {
    const admin = await isAdmin(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { data } = await db.reviewsAll();
    return NextResponse.json(data || []);
  }
  if (menu_id) {
    const { data } = await db.reviewsGet(menu_id);
    return NextResponse.json(data || []);
  }
  return NextResponse.json([]);
}

// POST /api/reviews  — { menu_id, menu_name, body, rating }
export async function POST(req) {
  const { menu_id, menu_name, body, rating } = await req.json();
  if (!menu_id || !body?.trim()) return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  if (body.trim().length > 300) return NextResponse.json({ error: "Too long (max 300 chars)" }, { status: 400 });
  const parsedRating = rating ? Math.min(5, Math.max(1, Number(rating))) : null;
  const { data, error } = await db.reviewInsert({
    id: Math.random().toString(36).slice(2) + Date.now().toString(36),
    menu_id,
    menu_name: menu_name || "",
    body: body.trim(),
    rating: parsedRating,
  });
  if (error) {
    console.error("[reviews POST]", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json(data);
}

// DELETE /api/reviews?id=x  (admin only)
export async function DELETE(req) {
  const admin = await isAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  await db.reviewDelete(id);
  return NextResponse.json({ ok: true });
}
