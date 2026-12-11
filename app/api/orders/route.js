import { NextResponse } from "next/server";
import { read, db, uid } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { createClient } from "@supabase/supabase-js";
const supabase = createClient("https://nangxwmjehrvvzpgzpye.supabase.co", "sb_publishable_dpXd7p0vKIJXJIoH1v7Fcg_CftKWpCG");

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data } = await supabase.from("orders").select("*").order("at", { ascending: false });
  return NextResponse.json(data || []);
}

export async function POST(req) {
  const b = await req.json();
  const { settings, menu } = await read();

  if (settings.isOpen === false)
    return NextResponse.json({ error: settings.closedMessage || "Store is currently closed" }, { status: 400 });

  if (!b.name?.trim() || !b.phone?.trim() || !b.items?.length)
    return NextResponse.json({ error: "Name, phone, and at least one dish are required" }, { status: 400 });

  const isDelivery = b.type === "delivery";
  if (isDelivery && settings.deliveryEnabled === false)
    return NextResponse.json({ error: "Delivery is currently unavailable; please choose Pickup" }, { status: 400 });
  if (isDelivery && !b.address?.trim())
    return NextResponse.json({ error: "Delivery address is required" }, { status: 400 });

  const items = b.items
    .map((i) => {
      const m = menu.find((x) => x.id === i.id && x.available);
      return m && { id: m.id, name: m.name, price: m.price, qty: Math.max(1, Math.min(50, Number(i.qty) || 1)) };
    })
    .filter(Boolean);

  if (!items.length) return NextResponse.json({ error: "Selected items are unavailable" }, { status: 400 });

  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const deliveryFee = isDelivery ? Math.max(0, Number(settings.deliveryFee) || 0) : 0;
  const maxNo = await db.orderMaxNo();

  const order = {
    id: uid(),
    no: maxNo + 1,
    name: b.name.trim(),
    phone: b.phone.trim(),
    type: isDelivery ? "delivery" : "pickup",
    address: isDelivery ? b.address.trim() : "",
    note: (b.note || "").trim(),
    items,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    status: "new",
    kitchenNote: "",
    at: new Date().toISOString(),
  };

  const { error } = await db.orderInsert(order);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ no: order.no, total: order.total, deliveryFee });
}

export async function PATCH(req) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, ...patch } = await req.json();
  const allowed = {};
  if (typeof patch.status === "string") allowed.status = patch.status;
  if (typeof patch.kitchenNote === "string") allowed.kitchenNote = patch.kitchenNote;
  const { error } = await db.orderUpdate(id, allowed);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req) {
  if (!await isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const clearStatus = searchParams.get("clear");

  if (id) {
    const { error } = await db.orderDelete(id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else if (clearStatus === "cancelled" || clearStatus === "done") {
    const { error } = await db.orderDeleteByStatus(clearStatus);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    return NextResponse.json({ error: "Missing id or clear parameter" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
