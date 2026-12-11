import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/reactions?menu_id=x  — single item
// GET /api/reactions?menu_ids=a,b,c  — batch, returns { [id]: { likes, dislikes, userReaction } }
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const session_id = req.cookies.get("sid")?.value || "";

  const menu_ids = searchParams.get("menu_ids");
  if (menu_ids) {
    const ids = menu_ids.split(",").filter(Boolean);
    const results = await Promise.all(ids.map((id) => db.reactionsGet(id)));
    const map = {};
    ids.forEach((id, i) => {
      const data = results[i].data || [];
      const mine = data.find((r) => r.session_id === session_id);
      map[id] = {
        likes: data.filter((r) => r.type === "like").length,
        dislikes: data.filter((r) => r.type === "dislike").length,
        userReaction: mine?.type || null,
      };
    });
    return NextResponse.json(map);
  }

  const menu_id = searchParams.get("menu_id");
  if (!menu_id) return NextResponse.json({ likes: 0, dislikes: 0, userReaction: null });
  const { data, error } = await db.reactionsGet(menu_id);
  if (error) console.error("[reactions GET]", error);
  const likes = (data || []).filter((r) => r.type === "like").length;
  const dislikes = (data || []).filter((r) => r.type === "dislike").length;
  const mine = (data || []).find((r) => r.session_id === session_id);
  return NextResponse.json({ likes, dislikes, userReaction: mine?.type || null });
}

// POST /api/reactions  — { menu_id, type: "like"|"dislike" }
export async function POST(req) {
  const { menu_id, type } = await req.json();
  if (!menu_id || !["like", "dislike"].includes(type))
    return NextResponse.json({ error: "Invalid" }, { status: 400 });

  let session_id = req.cookies.get("sid")?.value;
  const isNew = !session_id;
  if (!session_id) session_id = Math.random().toString(36).slice(2) + Date.now().toString(36);

  // toggle: same type → remove, different → update
  const { data: existing } = await db.reactionFind(menu_id, session_id);
  let action = "added";
  if (existing) {
    if (existing.type === type) {
      await db.reactionDelete(existing.id);
      action = "removed";
    } else {
      await db.reactionUpdate(existing.id, type);
      action = "updated";
    }
  } else {
    await db.reactionInsert({ id: Math.random().toString(36).slice(2), menu_id, type, session_id });
  }

  const { data: all } = await db.reactionsGet(menu_id);
  const likes = (all || []).filter((r) => r.type === "like").length;
  const dislikes = (all || []).filter((r) => r.type === "dislike").length;
  const userReaction = action === "removed" ? null : type;

  const res = NextResponse.json({ likes, dislikes, userReaction });
  if (isNew) res.cookies.set("sid", session_id, { path: "/", maxAge: 60 * 60 * 24 * 365, httpOnly: true, sameSite: "lax" });
  return res;
}
