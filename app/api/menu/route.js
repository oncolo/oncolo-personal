import { NextResponse } from "next/server";
import { db, uid } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { createClient } from "@supabase/supabase-js";
const supabase = createClient("https://nangxwmjehrvvzpgzpye.supabase.co", "sb_publishable_dpXd7p0vKIJXJIoH1v7Fcg_CftKWpCG");

export const dynamic = "force-dynamic";

export async function GET() {
  const { data } = await supabase.from("menu").select("*").order("id");
  return NextResponse.json(data || []);
}

export async function POST(req) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await req.json();
  const item = {
    id: uid(),
    name: (b.name || "").trim(),
    desc: (b.desc || "").trim(),
    price: Math.max(0, Number(b.price) || 0),
    cat: (b.cat || "Main Dishes").trim(),
    available: b.available !== false,
    featured: Boolean(b.featured),
    image: b.image?.trim() || "/images/bg-1.jpg",
  };
  if (!item.name) return NextResponse.json({ error: "Dish name is required" }, { status: 400 });
  const { data, error } = await db.menuInsert(item);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
