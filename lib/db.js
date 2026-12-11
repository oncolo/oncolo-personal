import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "";
if (!SUPABASE_URL || !SUPABASE_KEY) console.error("[db] Missing Supabase env vars — check .env.local");

let _client;
const sb = () => {
  if (!_client) _client = createClient(SUPABASE_URL, SUPABASE_KEY);
  return _client;
};

export const DEFAULT_SETTINGS = {
  isOpen: true,
  closedMessage: "We are temporarily closed for online orders. Please check back soon.",
  deliveryEnabled: true,
  deliveryFee: 0,
  prepMinutes: 25,
  hours: "Mon–Sun, 8:00 AM – 10:00 PM",
  address: "Bole Road, Addis Ababa",
  phone: "+251960277455",
  banner: "",
};

export const DEFAULT_ADMIN = {
  username: process.env.ADMIN_USERNAME || "admin",
  displayName: "Admin",
  role: "Store Manager",
  avatar: "/images/logo/logo-tight.png",
  passwordHash: "",
};

export const read = async () => {
  const client = sb();
  const [menuRes, ordersRes, settingsRes, adminRes] = await Promise.all([
    client.from("menu").select("*").order("id"),
    client.from("orders").select("*").order("at"),
    client.from("settings").select("*").eq("id", 1).single(),
    client.from("admin").select("*").eq("id", 1).single(),
  ]);
  return {
    menu: menuRes.data || [],
    orders: ordersRes.data || [],
    settings: { ...DEFAULT_SETTINGS, ...(settingsRes.data || {}) },
    admin: { ...DEFAULT_ADMIN, ...(adminRes.data || {}) },
  };
};

export const write = async (d) => {
  const client = sb();
  const ops = [];
  if (d.settings) ops.push(client.from("settings").upsert({ id: 1, ...d.settings }));
  if (d.admin) ops.push(client.from("admin").upsert({ id: 1, ...d.admin }));
  if (ops.length) await Promise.all(ops);
};

export const db = {
  menuInsert: (item) => sb().from("menu").insert(item).select().single(),
  menuUpdate: (id, patch) => sb().from("menu").update(patch).eq("id", id),
  menuDelete: (id) => sb().from("menu").delete().eq("id", id),

  orderInsert: (order) => sb().from("orders").insert(order).select().single(),
  orderUpdate: (id, patch) => sb().from("orders").update(patch).eq("id", id),
  orderDelete: (id) => sb().from("orders").delete().eq("id", id),
  orderDeleteByStatus: (status) => sb().from("orders").delete().eq("status", status),
  orderMaxNo: async () => {
    const { data } = await sb().from("orders").select("no").order("no", { ascending: false }).limit(1);
    return data?.[0]?.no || 0;
  },

  settingsSave: (s) => sb().from("settings").upsert({ id: 1, ...s }),
  adminSave: (a) => sb().from("admin").upsert({ id: 1, ...a }),

  reactionsGet: (menu_id) => sb().from("reactions").select("*").eq("menu_id", menu_id),
  reactionFind: (menu_id, session_id) => sb().from("reactions").select("*").eq("menu_id", menu_id).eq("session_id", session_id).maybeSingle(),
  reactionInsert: (r) => sb().from("reactions").insert(r),
  reactionUpdate: (id, type) => sb().from("reactions").update({ type }).eq("id", id),
  reactionDelete: (id) => sb().from("reactions").delete().eq("id", id),

  reviewsGet: (menu_id) => sb().from("reviews").select("*").eq("menu_id", menu_id).order("at", { ascending: false }),
  reviewsAll: () => sb().from("reviews").select("*").order("at", { ascending: false }),
  reviewInsert: (r) => sb().from("reviews").insert(r).select().single(),
  reviewDelete: (id) => sb().from("reviews").delete().eq("id", id),

  avgGet: (menu_id) => sb().from("average_ratings").select("*").eq("menu_id", menu_id).maybeSingle(),
  avgAll: () => sb().from("average_ratings").select("*").order("avg_rating", { ascending: false }),
};

export const uid = () => Math.random().toString(36).slice(2, 9);
