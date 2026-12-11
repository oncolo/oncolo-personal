import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const MIME_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  if (!file || typeof file === "string")
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });

  const ext = MIME_EXT[file.type];
  if (!ext)
    return NextResponse.json({ error: "Only JPG, PNG, and WebP images are supported" }, { status: 400 });

  const bytes = await file.arrayBuffer();
  if (bytes.byteLength > 4 * 1024 * 1024)
    return NextResponse.json({ error: "Image must be smaller than 4 MB" }, { status: 400 });

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );

  const filename = `dish-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  const { error } = await sb.storage
    .from("uploads")
    .upload(filename, Buffer.from(bytes), { contentType: file.type, upsert: true });

  if (error) {
    console.error("[upload] error:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data } = sb.storage.from("uploads").getPublicUrl(filename);
  return NextResponse.json({ url: data.publicUrl });
}
