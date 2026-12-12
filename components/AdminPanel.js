"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  IconAlert,
  IconAnalytics,
  IconBag,
  IconBell,
  IconBurger,
  IconCalendar,
  IconCamera,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconCopy,
  IconDashboard,
  IconDownload,
  IconEdit,
  IconExternal,
  IconEye,
  IconEyeOff,
  IconFile,
  IconLogout,
  IconMenu,
  IconOrders,
  IconPanelLeft,
  IconPhone,
  IconPlus,
  IconPrinter,
  IconRefresh,
  IconSearch,
  IconSettings,
  IconShield,
  IconStar,
  IconTrash,
  IconTrendingUp,
  IconTruck,
  IconUsers,
  IconVolumeOff,
  IconVolumeOn,
  IconThumbUp,
  IconThumbDown,
  IconMoon,
  IconSun,
  IconMapPin,
} from "@/components/Icons";

const STATUS_META = {
  new: { label: "New", next: "cooking", nextLabel: "Start Preparing" },
  cooking: { label: "Preparing", next: "ready", nextLabel: "Mark Ready" },
  ready: { label: "Ready", next: "done", nextLabel: "Complete" },
  done: { label: "Completed", next: null, nextLabel: null },
  cancelled: { label: "Cancelled", next: null, nextLabel: null },
};

const CAT_COLORS = ["#0e8f5b", "#f0b429", "#4f46e5", "#e0533c", "#0891b2", "#9333ea"];

const GALLERY_IMAGES = [
  { url: "/images/m1.jpg", label: "Doro Wat" },
  { url: "/images/m2.jpg", label: "Kitfo" },
  { url: "/images/m3.jpg", label: "Tire Siga" },
  { url: "/images/m4.jpg", label: "Beyaynetu" },
  { url: "/images/m5.jpg", label: "Shiro" },
  { url: "/images/m6.jpg", label: "Firfir" },
  { url: "/images/m7.jpg", label: "Ful" },
  { url: "/images/m8.jpg", label: "Buna" },
  { url: "/images/m9.jpg", label: "Spiced Tea" },
];

const AVATAR_PRESETS = [
  "/images/logo/logo-tight.png",
  "/images/m8.jpg",
  "/images/m1.jpg",
  "/images/m4.jpg",
];

const jsonReq = (method, body) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

function timeAgo(iso) {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.42);
  } catch {
    // Ignore audio restrictions
  }
}

function Sparkline({ points = [18, 28, 22, 36, 30, 44, 40] }) {
  const w = 110;
  const h = 32;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(1, max - min);
  const coords = points
    .map((p, i) => {
      const x = (i / Math.max(1, points.length - 1)) * w;
      const y = h - 4 - ((p - min) / span) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const d = coords.split(" ").reduce((acc, pt, i) => {
    const [x, y] = pt.split(",");
    return acc + (i === 0 ? `M${x},${y}` : ` L${x},${y}`);
  }, "");
  return (
    <svg className="kpi-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={d} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Panel({ adminUser = "admin" }) {
  const [tab, setTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [orders, setOrders] = useState([]);
  const [menu, setMenu] = useState([]);
  const [settings, setSettings] = useState({
    isOpen: true,
    closedMessage: "",
    deliveryEnabled: true,
    deliveryFee: 0,
    prepMinutes: 25,
    hours: "",
    address: "",
    phone: "",
    banner: "",
  });
  const [profile, setProfile] = useState({
    username: adminUser,
    displayName: "Admin",
    role: "Store Manager",
    avatar: "/images/logo/logo-tight.png",
  });

  const [loading, setLoading] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [toast, setToast] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const prevNewCount = useRef(null);
  const toastTimer = useRef(null);

  const [allReviews, setAllReviews] = useState([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [allReactions, setAllReactions] = useState({});
  const [newReviewCount, setNewReviewCount] = useState(0);
  const prevReviewCount = useRef(0);

  // Order filters
  const [orderStatus, setOrderStatus] = useState("all");
  const [orderType, setOrderType] = useState("all");
  const [orderQuery, setOrderQuery] = useState("");

  // Menu filters & dish modal
  const [menuQuery, setMenuQuery] = useState("");
  const [menuCat, setMenuCat] = useState("All");
  const [menuAvail, setMenuAvail] = useState("all");
  const [dishModal, setDishModal] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [savingDish, setSavingDish] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Customer search
  const [custQuery, setCustQuery] = useState("");

  // Report filters
  const [repStatus, setRepStatus] = useState("all");
  const [repType, setRepType] = useState("all");
  const [repFrom, setRepFrom] = useState("");
  const [repTo, setRepTo] = useState("");
  const [downloadingFmt, setDownloadingFmt] = useState("");

  // Profile & Password state
  const [profileForm, setProfileForm] = useState(profile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [showPw, setShowPw] = useState({ cur: false, nxt: false, cnf: false });
  const [pwMsg, setPwMsg] = useState({ type: "", text: "" });
  const [savingPw, setSavingPw] = useState(false);

  const notify = useCallback((msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  const load = useCallback(
    async (silent = false) => {
      try {
        const [o, m, s, p] = await Promise.all([
          fetch("/api/orders"),
          fetch("/api/menu"),
          fetch("/api/settings"),
          fetch("/api/profile"),
        ]);
        if (o.status === 401) {
          location.href = "/admin/login";
          return;
        }
        const [oData, mData, sData, pData] = await Promise.all([
          o.json(),
          m.json(),
          s.json(),
          p.ok ? p.json() : null,
        ]);
        const newCnt = oData.filter((x) => x.status === "new").length;
        if (prevNewCount.current !== null && newCnt > prevNewCount.current) {
          notify(`New order received (${newCnt} waiting)`);
          if (soundOn) playChime();
        }
        prevNewCount.current = newCnt;

        // Check for new reviews
        if (tab !== "reviews") {
          try {
            const rv = await fetch("/api/reviews?all=1");
            if (rv.ok) {
              const rvData = await rv.json();
              if (prevReviewCount.current > 0 && rvData.length > prevReviewCount.current) {
                const diff = rvData.length - prevReviewCount.current;
                setNewReviewCount((c) => c + diff);
                notify(`New review received!`);
                if (soundOn) playChime();
              }
              prevReviewCount.current = rvData.length;
            }
          } catch { /* ignore */ }
        }
        setOrders(oData);
        setMenu(mData);
        setSettings(sData);
        if (pData) {
          setProfile(pData);
          setProfileForm((prev) => (prev.username === pData.username && prev.displayName === pData.displayName ? prev : pData));
        }
      } catch {
        if (!silent) notify("Failed to refresh data");
      } finally {
        setLoading(false);
      }
    },
    [notify, soundOn]
  );

  useEffect(() => {
    load(true);
    const t = setInterval(() => load(true), 15000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!dishModal) return;
    const onKey = (e) => e.key === "Escape" && setDishModal(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dishModal]);

  const switchTab = (next) => {
    setTab(next);
    setSidebarOpen(false);
    if (next === "profile") {
      setProfileForm(profile);
      setPwMsg({ type: "", text: "" });
    }
    if (next === "reviews") {
      setNewReviewCount(0);
      fetch("/api/reviews?all=1").then((r) => r.json()).then((d) => { setAllReviews(d); setReviewsLoaded(true); prevReviewCount.current = d.length; });
      // load reactions for all menu items
      Promise.all(
        menu.map((m) => fetch(`/api/reactions?menu_id=${m.id}`).then((r) => r.json()).then((d) => [m.id, d]))
      ).then((entries) => setAllReactions(Object.fromEntries(entries)));
    }
  };

  const handleGlobalSearch = (val) => {
    setGlobalSearch(val);
    if (tab === "orders") setOrderQuery(val);
    else if (tab === "menu") setMenuQuery(val);
    else if (tab === "customers") setCustQuery(val);
  };

  // Order Actions
  const updateOrder = async (id, patch, msg) => {
    const r = await fetch("/api/orders", jsonReq("PATCH", { id, ...patch }));
    if (r.ok) {
      if (msg) notify(msg);
      load(true);
    }
  };

  const deleteOrder = async (o) => {
    if (!confirm(`Delete order #${o.no} from ${o.name}?`)) return;
    const r = await fetch(`/api/orders?id=${encodeURIComponent(o.id)}`, { method: "DELETE" });
    if (r.ok) {
      notify(`Order #${o.no} deleted`);
      load(true);
    }
  };

  const clearCancelled = async () => {
    const cnt = orders.filter((o) => o.status === "cancelled").length;
    if (!cnt || !confirm(`Permanently clear all ${cnt} cancelled orders?`)) return;
    const r = await fetch("/api/orders?clear=cancelled", { method: "DELETE" });
    if (r.ok) {
      notify("Cancelled orders cleared");
      load(true);
    }
  };

  const exportCsv = () => {
    const gross = filteredOrders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
    const completed = filteredOrders.filter((o) => o.status === "done").length;
    const SC = { new:"#fbe8e6", cooking:"#fdf3d7", ready:"#e1f5eb", done:"#e6efe9", cancelled:"#eceee9" };
    const ST = { new:"#a62b1f", cooking:"#845d00", ready:"#0e6b40", done:"#0e2f25", cancelled:"#5e6662" };
    const rows = filteredOrders.map((o) =>
      `<tr><td><b>#${o.no}</b></td><td>${new Date(o.at).toLocaleDateString("en-US",{day:"numeric",month:"short",year:"numeric"})}</td><td><strong>${o.name}</strong><br/><span style="color:#5d6a63;font-size:12px">${o.phone}</span></td><td>${o.type==="delivery"?`Delivery<br/><span style="font-size:11px;color:#5d6a63">${o.address||""}</span>`:"Pickup"}</td><td style="font-size:12px">${o.items.map((i)=>`${i.qty}\xd7 ${i.name}`).join("<br/>")}</td><td><b>${o.total.toLocaleString()} ETB</b></td><td><span style="background:${SC[o.status]||"#eee"};color:${ST[o.status]||"#333"};padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700">${(STATUS_META[o.status]||STATUS_META.new).label}</span></td><td style="font-size:12px;color:#5d6a63">${o.note||"-"}</td></tr>`
    ).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Gursha Orders Report</title><style>*{box-sizing:border-box;margin:0}body{font-family:system-ui,sans-serif;background:#f2efe7;color:#15201b;padding:24px}.sheet{background:#fff;border-radius:16px;padding:28px;max-width:1040px;margin:0 auto}.head{display:flex;justify-content:space-between;align-items:center;background:#0e2f25;color:#f6f4ee;padding:20px 24px;border-radius:12px;margin-bottom:20px}.brand{display:flex;align-items:center;gap:14px}.brand h1{font-size:17px;color:#f0b429;margin-bottom:2px}.brand p{font-size:12px;color:#b9c9c1}.meta{text-align:right;font-size:12px;color:#b9c9c1;line-height:1.7}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}.kpi{background:#f6f4ee;border:1px solid #ddd8ca;border-radius:10px;padding:12px 14px}.kpi small{display:block;font-size:11px;color:#5d6a63;text-transform:uppercase;margin-bottom:4px}.kpi b{font-size:22px;font-weight:800;color:#0e2f25}table{width:100%;border-collapse:collapse;font-size:13px}th{text-align:left;font-size:11px;text-transform:uppercase;color:#5d6a63;padding:8px 10px;border-bottom:2px solid #ddd8ca;background:#f6f4ee}td{padding:10px;border-bottom:1px solid #efeae0;vertical-align:top}.foot{margin-top:18px;text-align:center;font-size:11px;color:#9ba39e}@media print{body{background:#fff;padding:0}.sheet{padding:16px}}</style></head><body><div class="sheet"><div class="head"><div class="brand"><div><h1>GURSHA ETHIOPIAN RESTAURANT</h1><p>Orders Export &middot; ${new Date().toLocaleDateString("en-US",{day:"numeric",month:"long",year:"numeric"})}</p></div></div><div class="meta"><div>By: ${profile.displayName}</div><div>${settings.address||"Addis Ababa"}</div><div>${settings.phone||""}</div></div></div><div class="kpis"><div class="kpi"><small>Total Orders</small><b>${filteredOrders.length}</b></div><div class="kpi"><small>Gross Sales</small><b>${gross.toLocaleString()} ETB</b></div><div class="kpi"><small>Completed</small><b>${completed}</b></div><div class="kpi"><small>Cancelled</small><b>${filteredOrders.filter((o)=>o.status==="cancelled").length}</b></div></div><table><thead><tr><th>Order #</th><th>Date</th><th>Customer</th><th>Type</th><th>Items</th><th>Total</th><th>Status</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table><div class="foot">Generated ${new Date().toLocaleString()} &middot; Gursha Restaurant Management System</div></div></body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gursha-orders-${new Date().toISOString().slice(0,10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Report downloaded");
  };

  const printReceipt = (o) => {
    const win = window.open("", "_blank", "width=420,height=620");
    if (!win) return;
    const itemsHtml = o.items
      .map(
        (i) =>
          `<tr><td>${i.name} × ${i.qty}</td><td style="text-align:right">${i.price * i.qty} ETB</td></tr>`
      )
      .join("");
    win.document.write(`
      <!doctype html><html><head><title>Receipt #${o.no}</title>
      <style>
        body{font-family:system-ui,sans-serif;padding:24px;max-width:340px;margin:auto;color:#111}
        h2{margin:0 0 4px} .sub{color:#555;font-size:13px;margin-bottom:16px}
        table{width:100%;border-collapse:collapse;margin:12px 0}
        td{padding:6px 0;border-bottom:1px dashed #ccc;font-size:14px}
        .tot{font-weight:800;font-size:16px;border-top:2px solid #111;padding-top:8px;margin-top:8px;display:flex;justify-content:space-between}
        .meta{font-size:13px;line-height:1.5;margin-top:12px}
      </style></head><body>
      <h2>GURSHA RESTAURANT</h2>
      <div class="sub">Order #${o.no} · ${new Date(o.at).toLocaleString()}</div>
      <div class="meta">
        <strong>${o.name}</strong> · ${o.phone}<br/>
        ${o.type === "delivery" ? `Delivery: ${o.address}` : "Pickup"}
        ${o.note ? `<br/>Note: ${o.note}` : ""}
      </div>
      <table>${itemsHtml}</table>
      ${o.deliveryFee ? `<div style="display:flex;justify-content:space-between;font-size:13px"><span>Delivery Fee</span><span>${o.deliveryFee} ETB</span></div>` : ""}
      <div class="tot"><span>Total</span><span>${o.total} ETB</span></div>
      <script>window.onload=()=>{window.print();}</script>
      </body></html>
    `);
    win.document.close();
  };

  // Menu Actions
  const openAddDish = () =>
    setDishModal({
      mode: "add",
      data: {
        name: "",
        cat: categories[0] || "Main Dishes",
        price: "",
        desc: "",
        image: "/images/bg-1.jpg",
        available: true,
        featured: false,
      },
    });

  const openEditDish = (m) =>
    setDishModal({
      mode: "edit",
      data: {
        id: m.id,
        name: m.name,
        cat: m.cat,
        price: m.price,
        desc: m.desc || "",
        image: m.image || "/images/bg-1.jpg",
        available: m.available !== false,
        featured: Boolean(m.featured),
      },
    });

  const duplicateDish = async (m) => {
    const r = await fetch(
      "/api/menu",
      jsonReq("POST", {
        name: `${m.name} (Copy)`,
        cat: m.cat,
        price: m.price,
        desc: m.desc,
        image: m.image,
        available: m.available,
        featured: false,
      })
    );
    if (r.ok) {
      notify(`Duplicated "${m.name}"`);
      load(true);
    }
  };

  const quickUpdateDish = async (m, patch, msg) => {
    const r = await fetch(`/api/menu/${m.id}`, jsonReq("PUT", { ...m, ...patch }));
    if (r.ok) {
      if (msg) notify(msg);
      load(true);
    }
  };

  const deleteDish = async (m) => {
    if (!confirm(`Delete "${m.name}" from the menu?`)) return;
    const r = await fetch(`/api/menu/${m.id}`, { method: "DELETE" });
    if (r.ok) {
      notify(`Deleted "${m.name}"`);
      load(true);
    }
  };

  const uploadImageFile = async (file) => {
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    const res = await r.json();
    if (!r.ok) throw new Error(res.error || "Upload failed");
    return res.url;
  };

  const handleDishUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !dishModal) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      setDishModal((prev) => ({ ...prev, data: { ...prev.data, image: url } }));
      notify("Dish photo uploaded");
    } catch (err) {
      notify(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadImageFile(file);
      const updated = { ...profileForm, avatar: url };
      setProfileForm(updated);
      const r = await fetch("/api/profile", jsonReq("PUT", { action: "profile", ...updated }));
      if (r.ok) {
        const saved = await r.json();
        setProfile(saved);
        notify("Profile photo updated");
      }
    } catch (err) {
      notify(err.message || "Avatar upload failed");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const saveProfileForm = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const r = await fetch("/api/profile", jsonReq("PUT", { action: "profile", ...profileForm }));
      if (r.ok) {
        const saved = await r.json();
        setProfile(saved);
        setProfileForm(saved);
        notify("Profile updated");
      } else {
        const d = await r.json();
        notify(d.error || "Could not update profile");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const savePasswordForm = async (e) => {
    e.preventDefault();
    setPwMsg({ type: "", text: "" });
    setSavingPw(true);
    try {
      const r = await fetch("/api/profile", jsonReq("PUT", { action: "password", ...pwForm }));
      const d = await r.json();
      if (!r.ok) {
        setPwMsg({ type: "err", text: d.error || "Could not update password" });
      } else {
        setPwMsg({ type: "ok", text: d.message || "Password updated successfully" });
        setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        notify("Password changed");
      }
    } finally {
      setSavingPw(false);
    }
  };

  const saveDishModal = async (e) => {
    e.preventDefault();
    if (!dishModal || savingDish) return;
    setSavingDish(true);
    try {
      const d = dishModal.data;
      if (dishModal.mode === "add") {
        const r = await fetch("/api/menu", jsonReq("POST", d));
        if (r.ok) {
          notify(`Added "${d.name}"`);
          setDishModal(null);
          load(true);
        }
      } else {
        const r = await fetch(`/api/menu/${d.id}`, jsonReq("PUT", d));
        if (r.ok) {
          notify(`Updated "${d.name}"`);
          setDishModal(null);
          load(true);
        }
      }
    } finally {
      setSavingDish(false);
    }
  };

  const saveSettingsForm = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const r = await fetch("/api/settings", jsonReq("PUT", settings));
      if (r.ok) {
        setSettings(await r.json());
        notify("Store settings saved");
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleOpenQuick = async () => {
    const next = { ...settings, isOpen: !settings.isOpen };
    setSettings(next);
    const r = await fetch("/api/settings", jsonReq("PUT", next));
    if (r.ok) notify(next.isOpen ? "Store is now OPEN" : "Store is now CLOSED");
  };

  const logOut = async () => {
    await fetch("/api/login", { method: "DELETE" });
    location.href = "/admin/login";
  };

  const downloadReport = async (format) => {
    setDownloadingFmt(format);
    try {
      const qs = new URLSearchParams({
        format,
        status: repStatus,
        type: repType,
        from: repFrom,
        to: repTo,
      });
      const r = await fetch(`/api/report?${qs.toString()}`);
      if (!r.ok) {
        notify("Could not generate report");
        return;
      }
      const blob = await r.blob();
      const disp = r.headers.get("Content-Disposition") || "";
      const match = disp.match(/filename="([^"]+)"/);
      const filename = match ? match[1] : `gursha-report.${format}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Downloaded ${filename}`);
    } catch {
      notify("Report download failed");
    } finally {
      setDownloadingFmt("");
    }
  };

  // Metrics & Derived Data
  const statusCounts = useMemo(() => {
    const map = { all: orders.length, new: 0, cooking: 0, ready: 0, done: 0, cancelled: 0 };
    for (const o of orders) {
      if (map[o.status] !== undefined) map[o.status] += 1;
    }
    return map;
  }, [orders]);

  const activeQueueCount = statusCounts.new + statusCounts.cooking + statusCounts.ready;
  const activeOrders = useMemo(
    () => orders.filter((o) => ["new", "cooking", "ready"].includes(o.status)).slice(0, 6),
    [orders]
  );
  const completedOrders = orders.filter((o) => o.status === "done");
  const completedRevenue = completedOrders.reduce((s, o) => s + o.total, 0);
  const grossSales = orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
  const avgOrderValue = completedOrders.length ? Math.round(completedRevenue / completedOrders.length) : 0;
  const pickupCount = orders.filter((o) => o.type !== "delivery").length;
  const deliveryCount = orders.filter((o) => o.type === "delivery").length;
  const availableCount = menu.filter((m) => m.available).length;
  const soldOutItems = menu.filter((m) => !m.available);
  const featuredCount = menu.filter((m) => m.featured).length;
  const categories = useMemo(() => [...new Set(menu.map((m) => m.cat))], [menu]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatus !== "all" && o.status !== orderStatus) return false;
      if (orderType !== "all" && o.type !== orderType) return false;
      if (!q) return true;
      const inNo = `#${o.no}`.includes(q) || String(o.no) === q;
      const inName = (o.name || "").toLowerCase().includes(q);
      const inPhone = (o.phone || "").toLowerCase().includes(q);
      const inAddr = (o.address || "").toLowerCase().includes(q);
      const inItems = (o.items || []).some((i) => i.name.toLowerCase().includes(q));
      return inNo || inName || inPhone || inAddr || inItems;
    });
  }, [orders, orderStatus, orderType, orderQuery]);

  const filteredMenu = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    return menu.filter((m) => {
      if (menuCat !== "All" && m.cat !== menuCat) return false;
      if (menuAvail === "available" && !m.available) return false;
      if (menuAvail === "soldout" && m.available) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || (m.desc || "").toLowerCase().includes(q);
    });
  }, [menu, menuCat, menuAvail, menuQuery]);

  const customers = useMemo(() => {
    const map = new Map();
    for (const o of orders) {
      const key = (o.phone || o.name || "unknown").trim();
      const prev = map.get(key) || {
        key,
        name: o.name,
        phone: o.phone,
        orders: 0,
        spent: 0,
        lastAt: o.at,
        lastType: o.type,
      };
      prev.orders += 1;
      if (o.status !== "cancelled") prev.spent += o.total;
      if (new Date(o.at) > new Date(prev.lastAt)) {
        prev.lastAt = o.at;
        prev.name = o.name;
        prev.lastType = o.type;
      }
      map.set(key, prev);
    }
    const q = custQuery.trim().toLowerCase();
    return [...map.values()]
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
      .sort((a, b) => b.spent - a.spent);
  }, [orders, custQuery]);

  const analytics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "cancelled");
    const dishMap = new Map();
    const catMap = new Map();
    const menuById = new Map(menu.map((m) => [m.id, m]));

    for (const o of valid) {
      for (const item of o.items || []) {
        const rev = item.price * item.qty;
        const prev = dishMap.get(item.name) || { name: item.name, qty: 0, rev: 0, id: item.id };
        prev.qty += item.qty;
        prev.rev += rev;
        dishMap.set(item.name, prev);

        const catName = menuById.get(item.id)?.cat || "Other";
        catMap.set(catName, (catMap.get(catName) || 0) + rev);
      }
    }

    const topDishes = [...dishMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 6);
    const maxDishQty = Math.max(1, ...topDishes.map((d) => d.qty));
    const catStats = [...catMap.entries()].map(([cat, rev], i) => ({
      cat,
      rev,
      color: CAT_COLORS[i % CAT_COLORS.length],
    })).sort((a, b) => b.rev - a.rev);
    const totalCatRev = Math.max(1, catStats.reduce((s, c) => s + c.rev, 0));

    // Order trend series (last 7 non-cancelled orders or chronological values)
    const series = [...valid]
      .reverse()
      .slice(-8)
      .map((o) => ({ label: `#${o.no}`, val: o.total }));

    return { topDishes, maxDishQty, catStats, totalCatRev, validCount: valid.length, series, menuById };
  }, [orders, menu]);

  const reportFilteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (repStatus !== "all" && o.status !== repStatus) return false;
      if (repType !== "all" && o.type !== repType) return false;
      const day = new Date(o.at).toISOString().slice(0, 10);
      if (repFrom && day < repFrom) return false;
      if (repTo && day > repTo) return false;
      return true;
    });
  }, [orders, repStatus, repType, repFrom, repTo]);

  const reportGross = useMemo(
    () => reportFilteredOrders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0),
    [reportFilteredOrders]
  );

  // SVG Donut paths
  const donutSegments = useMemo(() => {
    const r = 52;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    return analytics.catStats.map((c) => {
      const frac = c.rev / analytics.totalCatRev;
      const dash = frac * circ;
      const seg = { ...c, dash, gap: circ - dash, offset: -offset };
      offset += dash;
      return seg;
    });
  }, [analytics]);

  const todayLabel = new Date().toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className={`dash-layout ${sidebarCollapsed ? "collapsed" : ""} ${darkMode ? "dark" : ""}`}>
      {sidebarOpen && <div className="dash-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* Left Sidebar */}
      <aside className={`dash-sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Dashboard navigation">
        <div className="dash-side-brand">
          <img src={profile.avatar || "/images/logo/logo-hero.png"} alt={profile.displayName} className="dash-side-logo" style={{borderRadius:"50%",objectFit:"cover"}} />
          <div className="side-brand-text">
            <strong>{profile.displayName}</strong>
            <small>{profile.role}</small>
          </div>
          <button type="button" className="dash-side-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <IconClose size={16} />
          </button>
        </div>

        <nav className="dash-nav">
          <button type="button" aria-current={tab === "overview" ? "page" : undefined} onClick={() => switchTab("overview")} title="Dashboard">
            <IconDashboard size={18} />
            <span className="nav-label">Dashboard</span>
          </button>
          <button type="button" aria-current={tab === "orders" ? "page" : undefined} onClick={() => switchTab("orders")} title="Orders">
            <IconOrders size={18} />
            <span className="nav-label">Orders</span>
            <span className={`side-badge ${statusCounts.new > 0 ? "hot" : ""}`}>{activeQueueCount || orders.length}</span>
          </button>
          <button type="button" aria-current={tab === "menu" ? "page" : undefined} onClick={() => switchTab("menu")} title="Menu Catalog">
            <IconMenu size={18} />
            <span className="nav-label">Menu Catalog</span>
            <span className="side-badge">{menu.length}</span>
          </button>
          <button type="button" aria-current={tab === "customers" ? "page" : undefined} onClick={() => switchTab("customers")} title="Customers">
            <IconUsers size={18} />
            <span className="nav-label">Customers</span>
            <span className="side-badge">{customers.length}</span>
          </button>
          <button type="button" aria-current={tab === "analytics" ? "page" : undefined} onClick={() => switchTab("analytics")} title="Analytics">
            <IconAnalytics size={18} />
            <span className="nav-label">Analytics</span>
          </button>
          <button type="button" aria-current={tab === "reports" ? "page" : undefined} onClick={() => switchTab("reports")} title="Reports">
            <IconFile size={18} />
            <span className="nav-label">Reports</span>
          </button>
          <button type="button" aria-current={tab === "tax" ? "page" : undefined} onClick={() => switchTab("tax")} title="Tax Report">
            <IconFile size={18} />
            <span className="nav-label">Tax Report</span>
          </button>
          <button type="button" aria-current={tab === "settings" ? "page" : undefined} onClick={() => switchTab("settings")} title="Store Settings">
            <IconSettings size={18} />
            <span className="nav-label">Store Settings</span>
          </button>
          <button type="button" aria-current={tab === "profile" ? "page" : undefined} onClick={() => switchTab("profile")} title="Profile & Security">
            <IconShield size={18} />
            <span className="nav-label">Profile &amp; Security</span>
          </button>
          <button type="button" aria-current={tab === "reviews" ? "page" : undefined} onClick={() => switchTab("reviews")} title="Customer Reviews">
            <IconStar size={18} />
            <span className="nav-label">Reviews</span>
            {newReviewCount > 0 && <span className="side-badge hot">{newReviewCount}</span>}
          </button>
        </nav>

        <div className="dash-side-foot">
          <button type="button" className={`side-store-pill ${settings.isOpen ? "open" : "closed"}`} onClick={toggleOpenQuick} title="Toggle Store Status">
            <span className="dot" />
            <span className="nav-label">{settings.isOpen ? "Store Open" : "Store Closed"}</span>
          </button>

          <a href="/" target="_blank" rel="noreferrer" className="side-link" title="View Storefront">
            <span className="nav-label">View Storefront</span>
            <IconExternal size={14} />
          </a>

          <button type="button" className="side-logout-btn" onClick={logOut} title="Logout">
            <IconLogout size={16} />
            <span className="nav-label">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="dash-main">
        <header className="dash-header">
          <div className="dash-header-left">
            <button type="button" className="dash-burger" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
              <IconBurger size={18} />
            </button>
            <button
              type="button"
              className="dash-collapse-btn"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <IconPanelLeft size={17} />
            </button>

            <div className="dash-search-box">
              <IconSearch size={16} className="dash-search-ic" />
              <input
                type="search"
                placeholder="Search orders, dishes, customers..."
                value={globalSearch}
                onChange={(e) => handleGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && tab === "overview" && globalSearch.trim()) {
                    setOrderQuery(globalSearch);
                    switchTab("orders");
                  }
                }}
              />
            </div>
          </div>

          <div className="dash-header-right">
            <span className="date-pill">
              <IconCalendar size={15} />
              <span>{todayLabel}</span>
            </span>

            <button
              type="button"
              className="hdr-icon-btn"
              onClick={() => {
                setOrderStatus("new");
                switchTab("orders");
              }}
              title="New orders"
              aria-label="View new orders"
            >
              <IconBell size={18} />
              {statusCounts.new > 0 && <span className="bell-badge">{statusCounts.new}</span>}
            </button>

            <button
              type="button"
              className="hdr-icon-btn"
              onClick={() => setSoundOn((s) => !s)}
              title={soundOn ? "Mute new-order chime" : "Enable new-order chime"}
              aria-label="Toggle order sound"
            >
              {soundOn ? <IconVolumeOn size={18} /> : <IconVolumeOff size={18} />}
            </button>

            <button
              type="button"
              className="hdr-icon-btn"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle dark mode"
            >
              {darkMode ? <IconSun size={18} /> : <IconMoon size={18} />}
            </button>

            <button type="button" className="hdr-icon-btn" onClick={() => load(false)} title="Refresh data" aria-label="Refresh data">
              <IconRefresh size={17} />
            </button>

            <button type="button" className="hdr-icon-btn" onClick={() => switchTab("settings")} title="Store Settings" aria-label="Store Settings">
              <IconSettings size={18} />
            </button>

            <button type="button" className="profile-pill" onClick={() => switchTab("profile")} title="Profile & Change Password">
              <img src={profile.avatar || "/images/logo/logo-tight.png"} alt={profile.displayName} className="profile-pill-img" />
              <div className="profile-pill-meta">
                <strong>{profile.displayName}</strong>
                <small>{profile.role}</small>
              </div>
              <IconChevronDown size={15} />
            </button>
          </div>
        </header>

        <div className="dash-content">
          {/* DASHBOARD OVERVIEW */}
          {tab === "overview" && (
            <>
              <section className="kpi-grad-grid" aria-label="Key performance indicators">
                <div className="kpi-grad c-indigo">
                  <div className="kpi-grad-top">
                    <div>
                      <span>Active Orders</span>
                      <strong>{activeQueueCount}</strong>
                    </div>
                    <span className="kpi-ic-box">
                      <IconOrders size={20} />
                    </span>
                  </div>
                  <Sparkline points={[1, 3, 2, 5, 4, 6, activeQueueCount + 1]} />
                  <small>{statusCounts.new} new · {statusCounts.cooking} cooking · {statusCounts.ready} ready</small>
                </div>

                <div className="kpi-grad c-emerald">
                  <div className="kpi-grad-top">
                    <div>
                      <span>Gross Sales</span>
                      <strong>{grossSales.toLocaleString()} ETB</strong>
                    </div>
                    <span className="kpi-ic-box">
                      <IconTrendingUp size={20} />
                    </span>
                  </div>
                  <Sparkline points={[420, 960, 780, 1400, 1800, 2600, Math.max(400, grossSales)]} />
                  <small>{completedRevenue.toLocaleString()} ETB completed · Avg {avgOrderValue} ETB</small>
                </div>

                <div className="kpi-grad c-amber">
                  <div className="kpi-grad-top">
                    <div>
                      <span>Total Customers</span>
                      <strong>{customers.length}</strong>
                    </div>
                    <span className="kpi-ic-box">
                      <IconUsers size={20} />
                    </span>
                  </div>
                  <Sparkline points={[1, 2, 2, 3, 4, 5, Math.max(1, customers.length)]} />
                  <small>{orders.length} total orders ({pickupCount} pickup · {deliveryCount} delivery)</small>
                </div>

                <div className="kpi-grad c-rose">
                  <div className="kpi-grad-top">
                    <div>
                      <span>Menu Status</span>
                      <strong>{availableCount}/{menu.length}</strong>
                    </div>
                    <span className="kpi-ic-box">
                      <IconMenu size={20} />
                    </span>
                  </div>
                  <Sparkline points={[9, 9, 8, 8, 9, 8, Math.max(1, availableCount)]} />
                  <small>{soldOutItems.length} sold out · {featuredCount} featured picks</small>
                </div>
              </section>

              {/* Row 2: Trend Line Chart + Category Donut Chart */}
              <section className="dash-charts-row">
                <div className="dash-box">
                  <div className="dash-box-head">
                    <div>
                      <h2>Recent Order Values</h2>
                      <small>Order amounts across recent tickets (ETB)</small>
                    </div>
                    <button type="button" className="adm-icon-btn" onClick={() => switchTab("analytics")}>
                      Full Analytics
                    </button>
                  </div>

                  {analytics.series.length < 2 ? (
                    <p className="adm-empty">More order data needed to display trend chart.</p>
                  ) : (
                    <div className="trend-chart-wrap">
                      {(() => {
                        const W = 520;
                        const H = 180;
                        const padX = 28;
                        const padY = 22;
                        const maxVal = Math.max(100, ...analytics.series.map((s) => s.val));
                        const pts = analytics.series.map((s, i) => {
                          const x = padX + (i / (analytics.series.length - 1)) * (W - padX * 2);
                          const y = H - padY - (s.val / maxVal) * (H - padY * 2);
                          return { ...s, x, y };
                        });
                        const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
                        const areaPath = `${linePath} L${pts[pts.length-1].x.toFixed(1)},${H-padY} L${pts[0].x.toFixed(1)},${H-padY} Z`;
                        return (
                          <svg viewBox={`0 0 ${W} ${H}`} className="trend-svg">
                            <defs>
                              <linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#0e8f5b" stopOpacity="0.28" />
                                <stop offset="100%" stopColor="#0e8f5b" stopOpacity="0.02" />
                              </linearGradient>
                            </defs>
                            {[0.25, 0.5, 0.75, 1].map((g) => {
                              const y = H - padY - g * (H - padY * 2);
                              return <path key={g} d={`M${padX},${y.toFixed(1)} L${W-padX},${y.toFixed(1)}`} stroke="#ebe6da" strokeDasharray="3 3" fill="none" />;
                            })}
                            <path d={areaPath} fill="url(#trendArea)" />
                            <path d={linePath} fill="none" stroke="#0e8f5b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                            {pts.map((p) => (
                              <g key={p.label}>
                                <circle cx={p.x} cy={p.y} r="4.5" fill="#fff" stroke="#0e8f5b" strokeWidth="2.5" />
                                <text x={p.x} y={H - 4} textAnchor="middle" fontSize="11" fill="#6b7280">
                                  {p.label}
                                </text>
                              </g>
                            ))}
                          </svg>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="dash-box">
                  <div className="dash-box-head">
                    <div>
                      <h2>Sales by Category</h2>
                      <small>Revenue distribution</small>
                    </div>
                  </div>

                  {analytics.catStats.length === 0 ? (
                    <p className="adm-empty">No category sales yet.</p>
                  ) : (
                    <div className="donut-layout">
                      <svg viewBox="0 0 140 140" className="donut-svg">
                        <circle cx="70" cy="70" r="52" fill="none" stroke="#eeeae0" strokeWidth="20" />
                        {donutSegments.map((s) => (
                          <circle
                            key={s.cat}
                            cx="70"
                            cy="70"
                            r="52"
                            fill="none"
                            stroke={s.color}
                            strokeWidth="20"
                            strokeDasharray={`${s.dash} ${s.gap}`}
                            strokeDashoffset={s.offset}
                            transform="rotate(-90 70 70)"
                          />
                        ))}
                        <text x="70" y="67" textAnchor="middle" fontSize="13" fontWeight="800" fill="#15201b">
                          {grossSales.toLocaleString()}
                        </text>
                        <text x="70" y="82" textAnchor="middle" fontSize="10" fill="#5d6a63">
                          ETB
                        </text>
                      </svg>

                      <ul className="donut-legend">
                        {analytics.catStats.map((c) => {
                          const pct = Math.round((c.rev / analytics.totalCatRev) * 100);
                          return (
                            <li key={c.cat}>
                              <span className="leg-dot" style={{ background: c.color }} />
                              <span className="leg-name">{c.cat}</span>
                              <b>{pct}%</b>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </section>

              {/* Row 3: Top Dishes Table + Low Stock Alert + Recent Orders */}
              <section className="dash-bottom-row">
                <div className="dash-box">
                  <div className="dash-box-head">
                    <div>
                      <h2>Top Selling Dishes</h2>
                      <small>Ranked by units ordered</small>
                    </div>
                    <button type="button" className="adm-icon-btn" onClick={() => switchTab("menu")}>
                      View Menu
                    </button>
                  </div>

                  {analytics.topDishes.length === 0 ? (
                    <p className="adm-empty">No dish sales yet.</p>
                  ) : (
                    <div className="table-scroll">
                      <table className="dash-table">
                      <thead>
                        <tr>
                          <th>Dish</th>
                          <th>Qty</th>
                          <th>Sales</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.topDishes.slice(0, 5).map((d) => {
                          const dishObj = analytics.menuById.get(d.id);
                          return (
                            <tr key={d.name}>
                              <td>
                                <div className="tbl-dish">
                                  <img src={dishObj?.image || "/images/bg-1.jpg"} alt={d.name} />
                                  <span>{d.name}</span>
                                </div>
                              </td>
                              <td>{d.qty}</td>
                              <td>
                                <b>{d.rev.toLocaleString()} ETB</b>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    </div>
                  )}
                </div>

                <div className="dash-box alert-box">
                  <div className="dash-box-head">
                    <div className="alert-title">
                      <IconAlert size={18} />
                      <div>
                        <h2>Stock &amp; Availability Alert</h2>
                        <small>{soldOutItems.length} item(s) marked sold out</small>
                      </div>
                    </div>
                  </div>

                  {soldOutItems.length === 0 ? (
                    <div className="stock-ok">
                      <IconCheck size={20} />
                      <span>All {menu.length} menu dishes are currently in stock.</span>
                    </div>
                  ) : (
                    <div className="alert-list">
                      {soldOutItems.map((m) => (
                        <div key={m.id} className="alert-row">
                          <img src={m.image || "/images/bg-1.jpg"} alt={m.name} />
                          <div>
                            <strong>{m.name}</strong>
                            <small>{m.cat} · {m.price} ETB</small>
                          </div>
                          <button
                            type="button"
                            className="restock-btn"
                            onClick={() => quickUpdateDish(m, { available: true }, `"${m.name}" restocked`)}
                          >
                            Restock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="dash-box">
                  <div className="dash-box-head">
                    <div>
                      <h2>Live Kitchen Queue</h2>
                      <small>Active incoming tickets</small>
                    </div>
                    <button type="button" className="adm-icon-btn" onClick={() => switchTab("orders")}>
                      All Orders
                    </button>
                  </div>

                  {activeOrders.length === 0 ? (
                    <p className="adm-empty">No active orders waiting.</p>
                  ) : (
                    <div className="ov-orders">
                      {activeOrders.slice(0, 4).map((o) => {
                        const meta = STATUS_META[o.status] || STATUS_META.new;
                        return (
                          <div key={o.id} className={`ov-order-row ${o.status}`}>
                            <div className="ov-order-main">
                              <div className="ov-order-top">
                                <span className={`st-badge ${o.status}`}>{meta.label}</span>
                                <strong>#{o.no} · {o.name}</strong>
                                <small>{timeAgo(o.at)}</small>
                              </div>
                              <p className="ov-order-items">
                                {o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")} · <b>{o.total} ETB</b>
                              </p>
                            </div>
                            {meta.next && (
                              <button
                                type="button"
                                className="advance-btn ov-adv"
                                onClick={() =>
                                  updateOrder(o.id, { status: meta.next }, `Order #${o.no} → ${STATUS_META[meta.next].label}`)
                                }
                              >
                                {meta.nextLabel}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </>
          )}

          {/* ORDERS TAB */}
          {tab === "orders" && (
            <section className="adm-panel">
              <div className="adm-toolbar">
                <input
                  type="search"
                  className="adm-search"
                  placeholder="Search by #order, name, phone, address, or dish..."
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                />

                <div className="adm-toolbar-right">
                  <div className="seg-compact">
                    {["all", "pickup", "delivery"].map((t) => (
                      <button key={t} type="button" aria-pressed={orderType === t} onClick={() => setOrderType(t)}>
                        {t === "all" ? "All Types" : t === "pickup" ? "Pickup" : "Delivery"}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="adm-icon-btn" onClick={exportCsv} disabled={filteredOrders.length === 0}>
                    <IconDownload size={15} />
                    <span>Export Report</span>
                  </button>
                  {statusCounts.cancelled > 0 && (
                    <button type="button" className="adm-danger-btn" onClick={clearCancelled}>
                      Clear Cancelled ({statusCounts.cancelled})
                    </button>
                  )}
                </div>
              </div>

              <div className="adm-pills">
                {[
                  ["all", "All"],
                  ["new", "New"],
                  ["cooking", "Preparing"],
                  ["ready", "Ready"],
                  ["done", "Completed"],
                  ["cancelled", "Cancelled"],
                ].map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={orderStatus === key} onClick={() => setOrderStatus(key)}>
                    {label} ({statusCounts[key]})
                  </button>
                ))}
              </div>

              {loading ? (
                <p className="adm-empty">Loading orders...</p>
              ) : filteredOrders.length === 0 ? (
                <div className="adm-empty">
                  <p>No orders match the current filter.</p>
                  {(orderStatus !== "all" || orderType !== "all" || orderQuery) && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => {
                        setOrderStatus("all");
                        setOrderType("all");
                        setOrderQuery("");
                      }}
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="adm-order-grid">
                  {filteredOrders.map((o) => {
                    const meta = STATUS_META[o.status] || STATUS_META.new;
                    return (
                      <article key={o.id} className={`ord-card ${o.status}`}>
                        <div className="ord-card-head">
                          <div>
                            <span className={`st-badge ${o.status}`}>{meta.label}</span>
                            <h3>
                              #{o.no} · {o.name}
                            </h3>
                          </div>
                          <div className="ord-price-col">
                            <b>{o.total} ETB</b>
                            <small title={new Date(o.at).toLocaleString()}>{timeAgo(o.at)}</small>
                          </div>
                        </div>

                        <div className="ord-meta">
                          <a href={`tel:${o.phone}`} className="ord-phone">
                            <IconPhone size={14} />
                            <span>{o.phone}</span>
                          </a>
                          <span className={`type-chip ${o.type}`}>
                            {o.type === "delivery" ? <IconTruck size={14} /> : <IconBag size={14} />}
                            <span>{o.type === "delivery" ? `Delivery: ${o.address}` : "Pickup"}</span>
                            {o.type === "delivery" && o.lat && (
                              <a
                                href={`https://www.google.com/maps?q=${o.lat},${o.lng}`}
                                target="_blank"
                                rel="noreferrer"
                                className="map-link"
                                title="View on map"
                              ><IconMapPin size={13} /> Map</a>
                            )}
                          </span>
                        </div>

                        <ul className="ord-items">
                          {o.items.map((i, idx) => (
                            <li key={idx}>
                              <span>
                                <b>{i.qty}×</b> {i.name}
                              </span>
                              <span>{i.price * i.qty} ETB</span>
                            </li>
                          ))}
                          {o.deliveryFee > 0 && (
                            <li className="ord-fee">
                              <span>Delivery Fee</span>
                              <span>{o.deliveryFee} ETB</span>
                            </li>
                          )}
                        </ul>

                        {o.note && <p className="ord-note">Customer note: &ldquo;{o.note}&rdquo;</p>}

                        <div className="ord-kitchen-note">
                          <input
                            type="text"
                            defaultValue={o.kitchenNote || ""}
                            placeholder="Add internal kitchen note (press Enter or blur to save)..."
                            onBlur={(e) => {
                              if (e.target.value !== (o.kitchenNote || "")) {
                                updateOrder(o.id, { kitchenNote: e.target.value }, "Kitchen note saved");
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") e.currentTarget.blur();
                            }}
                          />
                        </div>

                        <div className="ord-actions">
                          {meta.next && (
                            <button
                              type="button"
                              className="advance-btn"
                              onClick={() =>
                                updateOrder(o.id, { status: meta.next }, `Order #${o.no} → ${STATUS_META[meta.next].label}`)
                              }
                            >
                              {meta.nextLabel}
                            </button>
                          )}

                          <select
                            aria-label={`Change status for order #${o.no}`}
                            value={o.status}
                            onChange={(e) => updateOrder(o.id, { status: e.target.value }, `Order #${o.no} updated`)}
                            className="status-select"
                          >
                            {Object.entries(STATUS_META).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                          </select>

                          <button type="button" className="adm-icon-btn" onClick={() => printReceipt(o)} title="Print Receipt">
                            <IconPrinter size={15} />
                          </button>

                          <button type="button" className="adm-danger-icon" onClick={() => deleteOrder(o)} title="Delete Order">
                            <IconTrash size={15} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* MENU TAB */}
          {tab === "menu" && (
            <section className="adm-panel">
              <div className="adm-toolbar">
                <input
                  type="search"
                  className="adm-search"
                  placeholder="Search dishes by name or description..."
                  value={menuQuery}
                  onChange={(e) => setMenuQuery(e.target.value)}
                />

                <div className="adm-toolbar-right">
                  <div className="seg-compact">
                    {[
                      ["all", "All"],
                      ["available", "Available"],
                      ["soldout", "Sold Out"],
                    ].map(([k, l]) => (
                      <button key={k} type="button" aria-pressed={menuAvail === k} onClick={() => setMenuAvail(k)}>
                        {l}
                      </button>
                    ))}
                  </div>

                  <button type="button" className="btn" onClick={openAddDish}>
                    <IconPlus size={16} />
                    <span>Add Dish</span>
                  </button>
                </div>
              </div>

              <div className="adm-pills">
                <button type="button" aria-pressed={menuCat === "All"} onClick={() => setMenuCat("All")}>
                  All Categories ({menu.length})
                </button>
                {categories.map((c) => (
                  <button key={c} type="button" aria-pressed={menuCat === c} onClick={() => setMenuCat(c)}>
                    {c}
                  </button>
                ))}
              </div>

              <div className="adm-menu-grid">
                {filteredMenu.map((m) => (
                  <article key={m.id} className={`adm-dish-card ${!m.available ? "sold" : ""}`}>
                    <div className="adm-dish-media">
                      <img src={m.image || "/images/bg-1.jpg"} alt={m.name} />
                      <button
                        type="button"
                        className={`star-btn ${m.featured ? "active" : ""}`}
                        onClick={() =>
                          quickUpdateDish(
                            m,
                            { featured: !m.featured },
                            m.featured ? "Removed featured badge" : "Marked as Chef's Pick"
                          )
                        }
                        title="Toggle Chef's Pick badge"
                      >
                        <IconStar filled={Boolean(m.featured)} size={13} />
                        <span>{m.featured ? "Chef's Pick" : "Feature"}</span>
                      </button>
                      <button
                        type="button"
                        className={`avail-pill ${m.available ? "on" : "off"}`}
                        onClick={() =>
                          quickUpdateDish(
                            m,
                            { available: !m.available },
                            m.available ? `"${m.name}" marked Sold Out` : `"${m.name}" is now Available`
                          )
                        }
                      >
                        {m.available ? "Available" : "Sold Out"}
                      </button>
                    </div>

                    <div className="adm-dish-body">
                      <div className="adm-dish-head">
                        <div>
                          <small className="adm-dish-cat">{m.cat}</small>
                          <h3>{m.name}</h3>
                        </div>
                        <b className="adm-dish-price">{m.price} ETB</b>
                      </div>
                      <p className="adm-dish-desc">{m.desc || "No description"}</p>

                      <div className="adm-dish-actions">
                        <button type="button" className="adm-icon-btn" onClick={() => openEditDish(m)}>
                          <IconEdit size={14} />
                          <span>Edit</span>
                        </button>
                        <button type="button" className="adm-icon-btn" onClick={() => duplicateDish(m)}>
                          <IconCopy size={14} />
                          <span>Duplicate</span>
                        </button>
                        <button type="button" className="adm-danger-icon" onClick={() => deleteDish(m)} title="Delete Dish">
                          <IconTrash size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* CUSTOMERS TAB */}
          {tab === "customers" && (
            <section className="adm-panel">
              <div className="adm-toolbar">
                <input
                  type="search"
                  className="adm-search"
                  placeholder="Search customers by name or phone..."
                  value={custQuery}
                  onChange={(e) => setCustQuery(e.target.value)}
                />
              </div>

              <div className="dash-box">
                {customers.length === 0 ? (
                  <p className="adm-empty">No customer records yet.</p>
                ) : (
                  <div className="table-scroll">
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Phone</th>
                        <th>Orders</th>
                        <th>Total Spent</th>
                        <th>Preferred</th>
                        <th>Last Order</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c.key}>
                          <td>
                            <strong>{c.name}</strong>
                          </td>
                          <td>
                            <a href={`tel:${c.phone}`} className="ord-phone">
                              {c.phone}
                            </a>
                          </td>
                          <td>{c.orders}</td>
                          <td>
                            <b>{c.spent.toLocaleString()} ETB</b>
                          </td>
                          <td>{c.lastType === "delivery" ? "Delivery" : "Pickup"}</td>
                          <td>{timeAgo(c.lastAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ANALYTICS TAB */}
          {tab === "analytics" && (
            <section className="adm-analytics-grid">
              <div className="ana-card">
                <h3>Top Selling Dishes</h3>
                <p className="ana-sub">Based on {analytics.validCount} active &amp; completed orders</p>
                {analytics.topDishes.length === 0 ? (
                  <p className="adm-empty">No order data yet.</p>
                ) : (
                  <div className="ana-bars">
                    {analytics.topDishes.map((d) => (
                      <div key={d.name} className="ana-bar-row">
                        <div className="ana-bar-label">
                          <strong>{d.name}</strong>
                          <span>
                            {d.qty} sold · {d.rev.toLocaleString()} ETB
                          </span>
                        </div>
                        <div className="ana-track">
                          <div className="ana-fill" style={{ width: `${(d.qty / analytics.maxDishQty) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ana-card">
                <h3>Revenue by Category</h3>
                <p className="ana-sub">Share of gross dish sales</p>
                {analytics.catStats.length === 0 ? (
                  <p className="adm-empty">No category data yet.</p>
                ) : (
                  <div className="ana-bars">
                    {analytics.catStats.map((c) => {
                      const pct = Math.round((c.rev / analytics.totalCatRev) * 100);
                      return (
                        <div key={c.cat} className="ana-bar-row">
                          <div className="ana-bar-label">
                            <strong>{c.cat}</strong>
                            <span>
                              {c.rev.toLocaleString()} ETB ({pct}%)
                            </span>
                          </div>
                          <div className="ana-track">
                            <div className="ana-fill gold" style={{ width: `${pct}%`, background: c.color }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="ana-card ana-wide">
                <h3>Order Pipeline &amp; Fulfillment</h3>
                <div className="ana-funnel">
                  {Object.entries(STATUS_META).map(([k, v]) => (
                    <div key={k} className={`funnel-box ${k}`}>
                      <b>{statusCounts[k]}</b>
                      <span>{v.label}</span>
                    </div>
                  ))}
                  <div className="funnel-box">
                    <b>{orders.length ? Math.round((pickupCount / orders.length) * 100) : 0}%</b>
                    <span>Pickup Share</span>
                  </div>
                  <div className="funnel-box">
                    <b>{orders.length ? Math.round((deliveryCount / orders.length) * 100) : 0}%</b>
                    <span>Delivery Share</span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* TAX REPORT TAB */}
          {tab === "tax" && (
            <section className="adm-panel">
              <div className="dash-box">
                <div className="dash-box-head">
                  <div>
                    <h2>ERCA Tax Report</h2>
                    <small>Ethiopian Revenue and Customs Authority — VAT · TOT · Schedule C</small>
                  </div>
                </div>

                <div className="seg-compact" style={{ marginBottom: "1rem", flexWrap: "wrap", display: "inline-flex" }}>
                  {[
                    { label: "1 Month", months: 1 },
                    { label: "3 Months", months: 3 },
                    { label: "6 Months", months: 6 },
                    { label: "1 Year", months: 12 },
                    { label: "All Time", months: 0 },
                  ].map(({ label, months }) => {
                    const isActive = (() => {
                      if (months === 0) return !repFrom && !repTo;
                      const from = new Date(); from.setMonth(from.getMonth() - months);
                      return repFrom === from.toISOString().slice(0, 10);
                    })();
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          if (months === 0) { setRepFrom(""); setRepTo(""); }
                          else {
                            const from = new Date(); from.setMonth(from.getMonth() - months);
                            setRepFrom(from.toISOString().slice(0, 10));
                            setRepTo(new Date().toISOString().slice(0, 10));
                          }
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="rep-filters">
                  <label>
                    From Date
                    <input type="date" value={repFrom} onChange={(e) => setRepFrom(e.target.value)} />
                  </label>
                  <label>
                    To Date
                    <input type="date" value={repTo} onChange={(e) => setRepTo(e.target.value)} />
                  </label>
                </div>

                {/* Live tax preview */}
                <div className="rep-sheet-kpis" style={{ marginBottom: "1.2rem" }}>
                  <div>
                    <small>Period: {repFrom || "All"} — {repTo || "Now"}</small>
                    <b>{reportFilteredOrders.filter(o => o.status !== "cancelled").length} Orders</b>
                  </div>
                  <div>
                    <small>VAT (15/115)</small>
                    <b style={{ color: "#a62b1f" }}>{Math.round(reportGross * 15 / 115).toLocaleString()} ETB</b>
                  </div>
                  <div>
                    <small>Sales Excl. VAT</small>
                    <b>{Math.round(reportGross - reportGross * 15 / 115).toLocaleString()} ETB</b>
                  </div>
                  <div>
                    <small>TOT (2%)</small>
                    <b style={{ color: "#a62b1f" }}>{Math.round((reportGross - reportGross * 15 / 115) * 0.02).toLocaleString()} ETB</b>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn"
                  onClick={() => downloadReport("tax")}
                  disabled={Boolean(downloadingFmt)}
                  style={{ width: "100%" }}
                >
                  <IconDownload size={16} />
                  {downloadingFmt === "tax" ? "Generating..." : "Download ERCA Tax Report (XLSX)"}
                </button>
              </div>
            </section>
          )}

          {/* REPORTS TAB */}
          {tab === "reports" && (
            <section className="adm-panel">
              <div className="dash-box">
                <div className="dash-box-head">
                  <div>
                    <h2>Report Filters &amp; Export Templates</h2>
                    <small>Filter orders and download formatted templates in Excel, Word, SQL, Node.js, or JSON</small>
                  </div>
                  <button type="button" className="adm-icon-btn" onClick={() => window.print()}>
                    <IconPrinter size={15} />
                    <span>Print Template</span>
                  </button>
                </div>

                <div className="rep-filters">
                  <label>
                    Status
                    <select className="status-select" value={repStatus} onChange={(e) => setRepStatus(e.target.value)}>
                      <option value="all">All Statuses</option>
                      <option value="new">New</option>
                      <option value="cooking">Preparing</option>
                      <option value="ready">Ready</option>
                      <option value="done">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </label>
                  <label>
                    Fulfillment Type
                    <select className="status-select" value={repType} onChange={(e) => setRepType(e.target.value)}>
                      <option value="all">All Types</option>
                      <option value="pickup">Pickup</option>
                      <option value="delivery">Delivery</option>
                    </select>
                  </label>
                  <label>
                    From Date
                    <input type="date" value={repFrom} onChange={(e) => setRepFrom(e.target.value)} />
                  </label>
                  <label>
                    To Date
                    <input type="date" value={repTo} onChange={(e) => setRepTo(e.target.value)} />
                  </label>
                </div>

                <div className="rep-export-grid">
                  <button
                    type="button"
                    className="rep-card xl"
                    onClick={() => downloadReport("xlsx")}
                    disabled={Boolean(downloadingFmt)}
                  >
                    <div className="rep-card-top">
                      <span className="rep-ext">XLSX</span>
                      <IconDownload size={16} />
                    </div>
                    <strong>{downloadingFmt === "xlsx" ? "Generating..." : "Excel Workbook"}</strong>
                    <small>4 styled sheets: Summary, Orders, Menu &amp; Customers</small>
                  </button>

                  <button
                    type="button"
                    className="rep-card wd"
                    onClick={() => downloadReport("docx")}
                    disabled={Boolean(downloadingFmt)}
                  >
                    <div className="rep-card-top">
                      <span className="rep-ext">DOCX</span>
                      <IconDownload size={16} />
                    </div>
                    <strong>{downloadingFmt === "docx" ? "Generating..." : "Word Document"}</strong>
                    <small>Formatted executive report template with tables</small>
                  </button>

                  <button
                    type="button"
                    className="rep-card sq"
                    onClick={() => downloadReport("sql")}
                    disabled={Boolean(downloadingFmt)}
                  >
                    <div className="rep-card-top">
                      <span className="rep-ext">SQL</span>
                      <IconDownload size={16} />
                    </div>
                    <strong>{downloadingFmt === "sql" ? "Generating..." : "SQL Script"}</strong>
                    <small>CREATE TABLE + INSERT dump + report queries</small>
                  </button>

                  <button
                    type="button"
                    className="rep-card nj"
                    onClick={() => downloadReport("js")}
                    disabled={Boolean(downloadingFmt)}
                  >
                    <div className="rep-card-top">
                      <span className="rep-ext">NJS</span>
                      <IconDownload size={16} />
                    </div>
                    <strong>{downloadingFmt === "js" ? "Generating..." : "Node.js Module"}</strong>
                    <small>Executable .js report module (node gursha-report.js)</small>
                  </button>

                  <button
                    type="button"
                    className="rep-card js"
                    onClick={() => downloadReport("json")}
                    disabled={Boolean(downloadingFmt)}
                  >
                    <div className="rep-card-top">
                      <span className="rep-ext">JSON</span>
                      <IconDownload size={16} />
                    </div>
                    <strong>{downloadingFmt === "json" ? "Generating..." : "JSON Template"}</strong>
                    <small>Structured JSON report &amp; KPI payload</small>
                  </button>

                  <button
                    type="button"
                    className="rep-card tx"
                    onClick={() => downloadReport("tax")}
                    disabled={Boolean(downloadingFmt)}
                  >
                    <div className="rep-card-top">
                      <span className="rep-ext">TAX</span>
                      <IconDownload size={16} />
                    </div>
                    <strong>{downloadingFmt === "tax" ? "Generating..." : "Tax Report (XLSX)"}</strong>
                    <small>VAT 15% &amp; Withholding Tax 2% — per order &amp; summary</small>
                  </button>
                </div>
              </div>

              {/* Live Styled Report Template Preview */}
              <article className="rep-sheet">
                <header className="rep-sheet-head">
                  <div className="rep-sheet-brand">
                    <img src="/images/logo/logo-hero.png" alt="Gursha" />
                    <div>
                      <h2>GURSHA ETHIOPIAN RESTAURANT</h2>
                      <p>Executive Sales &amp; Operations Report Template</p>
                      <small className="rep-addr">
                        {settings.address} · {settings.phone} · {settings.hours}
                      </small>
                    </div>
                  </div>
                  <div className="rep-sheet-meta">
                    <span>Generated: {todayLabel}</span>
                    <span>Prepared By: {profile.displayName}</span>
                    <span>
                      Scope: {repStatus} / {repType}
                    </span>
                  </div>
                </header>

                <div className="rep-sheet-kpis">
                  <div>
                    <small>Matching Orders</small>
                    <b>{reportFilteredOrders.length}</b>
                  </div>
                  <div>
                    <small>Gross Sales (Non-Cancelled)</small>
                    <b>{reportGross.toLocaleString()} ETB</b>
                  </div>
                  <div>
                    <small>Active Menu Items</small>
                    <b>
                      {availableCount} / {menu.length}
                    </b>
                  </div>
                  <div>
                    <small>Unique Customers</small>
                    <b>{customers.length}</b>
                  </div>
                </div>

                <h3 className="rep-sec-title">Order Breakdown ({reportFilteredOrders.length})</h3>
                {reportFilteredOrders.length === 0 ? (
                  <p className="adm-empty">No orders match the selected report filters.</p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table className="dash-table">
                      <thead>
                        <tr>
                          <th>Order #</th>
                          <th>Date</th>
                          <th>Customer</th>
                          <th>Type</th>
                          <th>Items</th>
                          <th>Total</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reportFilteredOrders.map((o) => (
                          <tr key={o.id}>
                            <td>
                              <b>#{o.no}</b>
                            </td>
                            <td>{new Date(o.at).toLocaleDateString()}</td>
                            <td>
                              {o.name} ({o.phone})
                            </td>
                            <td>{o.type}</td>
                            <td>{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                            <td>
                              <b>{o.total.toLocaleString()} ETB</b>
                            </td>
                            <td>
                              <span className={`st-badge ${o.status}`}>{(STATUS_META[o.status] || STATUS_META.new).label}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            </section>
          )}

          {/* SETTINGS TAB */}
          {tab === "settings" && (
            <section className="adm-panel">
              <form className="settings-form" onSubmit={saveSettingsForm}>
                <div className="settings-grid">
                  <div className="settings-card">
                    <h3>Store Availability</h3>
                    <label className="switch-row">
                      <span>Accepting Online Orders</span>
                      <input
                        type="checkbox"
                        checked={settings.isOpen}
                        onChange={(e) => setSettings({ ...settings, isOpen: e.target.checked })}
                      />
                    </label>

                    <label>
                      Closed Notice Message
                      <input
                        value={settings.closedMessage}
                        onChange={(e) => setSettings({ ...settings, closedMessage: e.target.value })}
                        placeholder="Shown when store is closed..."
                      />
                    </label>

                    <label>
                      Storefront Announcement Banner
                      <input
                        value={settings.banner}
                        onChange={(e) => setSettings({ ...settings, banner: e.target.value })}
                        placeholder="Optional promo or special (leave blank to hide)"
                      />
                    </label>
                  </div>

                  <div className="settings-card">
                    <h3>Delivery &amp; Kitchen</h3>
                    <label className="switch-row">
                      <span>Enable Delivery Orders</span>
                      <input
                        type="checkbox"
                        checked={settings.deliveryEnabled}
                        onChange={(e) => setSettings({ ...settings, deliveryEnabled: e.target.checked })}
                      />
                    </label>

                    <label>
                      Delivery Fee (ETB)
                      <input
                        type="number"
                        min="0"
                        value={settings.deliveryFee}
                        onChange={(e) => setSettings({ ...settings, deliveryFee: Number(e.target.value) || 0 })}
                      />
                    </label>

                    <label>
                      Estimated Prep Time (Minutes)
                      <input
                        type="number"
                        min="5"
                        max="180"
                        value={settings.prepMinutes}
                        onChange={(e) => setSettings({ ...settings, prepMinutes: Number(e.target.value) || 25 })}
                      />
                    </label>
                  </div>

                  <div className="settings-card settings-wide">
                    <h3>Restaurant Details</h3>
                    <div className="settings-three">
                      <label>
                        Opening Hours
                        <input
                          value={settings.hours}
                          onChange={(e) => setSettings({ ...settings, hours: e.target.value })}
                        />
                      </label>
                      <label>
                        Address
                        <input
                          value={settings.address}
                          onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                        />
                      </label>
                      <label>
                        Contact Phone
                        <input
                          value={settings.phone}
                          onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="settings-save">
                  <button type="submit" className="btn" disabled={savingSettings}>
                    {savingSettings ? "Saving..." : "Save Settings"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* REVIEWS TAB */}
          {tab === "reviews" && (
            <section className="adm-panel">
              <div className="dash-box">
                <div className="dash-box-head">
                  <div><h2>Most Liked Dishes</h2><small>Based on customer reactions</small></div>
                </div>
                <div className="reactions-summary-grid">
                  {menu
                    .map((m) => ({
                      ...m,
                      likes: allReactions[m.id]?.likes || 0,
                      dislikes: allReactions[m.id]?.dislikes || 0,
                    }))
                    .filter((m) => m.likes > 0 || m.dislikes > 0)
                    .sort((a, b) => b.likes - a.likes)
                    .map((m) => (
                      <div key={m.id} className="reaction-summary-row">
                        <img src={m.image || "/images/bg-1.jpg"} alt={m.name} />
                        <div className="reaction-summary-info">
                          <strong>{m.name}</strong>
                          <div className="reaction-summary-counts">
                            <span className="rscount like"><IconThumbUp size={13} /> {m.likes}</span>
                            <span className="rscount dislike"><IconThumbDown size={13} /> {m.dislikes}</span>
                          </div>
                        </div>
                        <div className="reaction-bar-wrap">
                          <div className="reaction-bar like" style={{ width: `${Math.round((m.likes / Math.max(1, m.likes + m.dislikes)) * 100)}%` }} />
                        </div>
                      </div>
                    ))}
                  {menu.filter((m) => (allReactions[m.id]?.likes || 0) > 0 || (allReactions[m.id]?.dislikes || 0) > 0).length === 0 && (
                    <p className="adm-empty">No reactions yet.</p>
                  )}
                </div>
              </div>

              <div className="dash-box">
                <div className="dash-box-head">
                  <div><h2>Customer Reviews</h2><small>{allReviews.length} reviews</small></div>
                  <button type="button" className="adm-icon-btn" onClick={() =>
                    fetch("/api/reviews?all=1").then((r) => r.json()).then(setAllReviews)
                  }><IconRefresh size={15} /> Refresh</button>
                </div>
                {allReviews.length === 0 ? (
                  <p className="adm-empty">No customer reviews yet.</p>
                ) : (
                  <div className="reviews-admin-list">
                    {allReviews.map((rv) => (
                      <div key={rv.id} className="review-admin-row">
                        <div className="review-admin-meta">
                          <span className="review-dish-tag">{rv.menu_name}</span>
                          <small>{new Date(rv.at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</small>
                        </div>
                        <p>{rv.body}</p>
                        <button type="button" className="adm-danger-icon" title="Delete" onClick={async () => {
                          await fetch(`/api/reviews?id=${rv.id}`, { method: "DELETE" });
                          setAllReviews((prev) => prev.filter((r) => r.id !== rv.id));
                          notify("Review deleted");
                        }}><IconTrash size={14} /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* PROFILE & SECURITY TAB */}
          {tab === "profile" && (
            <section className="profile-grid">
              <form className="dash-box" onSubmit={saveProfileForm}>
                <div className="dash-box-head">
                  <div>
                    <h2>Profile Photo &amp; Account</h2>
                    <small>Update your avatar, display name, and sign-in username</small>
                  </div>
                </div>

                <div className="avatar-editor">
                  <img
                    src={profileForm.avatar || "/images/logo/logo-tight.png"}
                    alt={profileForm.displayName}
                    className="avatar-big"
                  />
                  <div>
                    <label className="upload-btn">
                      <IconCamera size={15} />
                      <span>{uploadingAvatar ? "Uploading..." : "Upload Profile Photo"}</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handleAvatarUpload} />
                    </label>
                    <small className="avatar-hint">JPG, PNG, or WebP up to 4 MB, or select a preset below</small>
                    <div className="avatar-presets">
                      {AVATAR_PRESETS.map((url) => (
                        <button
                          key={url}
                          type="button"
                          className={`gal-thumb ${profileForm.avatar === url ? "active" : ""}`}
                          onClick={() => setProfileForm({ ...profileForm, avatar: url })}
                        >
                          <img src={url} alt="Preset avatar" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="two-col">
                  <label>
                    Display Name
                    <input
                      required
                      value={profileForm.displayName}
                      onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                    />
                  </label>
                  <label>
                    Role Title
                    <input
                      value={profileForm.role}
                      onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                    />
                  </label>
                </div>

                <label>
                  Login Username
                  <input
                    required
                    value={profileForm.username}
                    onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                  />
                </label>

                <button type="submit" className="btn" style={{ marginTop: "1.2rem" }} disabled={savingProfile}>
                  {savingProfile ? "Saving Profile..." : "Save Profile"}
                </button>
              </form>

              <form className="dash-box" onSubmit={savePasswordForm}>
                <div className="dash-box-head">
                  <div>
                    <h2>Change Password</h2>
                    <small>Secure your admin portal with a new password</small>
                  </div>
                </div>

                <label>
                  Current Password
                  <div className="pass-wrap">
                    <input
                      type={showPw.cur ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={pwForm.currentPassword}
                      onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                    />
                    <button
                      type="button"
                      className="pass-toggle"
                      onClick={() => setShowPw({ ...showPw, cur: !showPw.cur })}
                      aria-label="Toggle current password"
                    >
                      {showPw.cur ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                    </button>
                  </div>
                </label>

                <label>
                  New Password
                  <div className="pass-wrap">
                    <input
                      type={showPw.nxt ? "text" : "password"}
                      required
                      minLength={4}
                      autoComplete="new-password"
                      value={pwForm.newPassword}
                      onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                    />
                    <button
                      type="button"
                      className="pass-toggle"
                      onClick={() => setShowPw({ ...showPw, nxt: !showPw.nxt })}
                      aria-label="Toggle new password"
                    >
                      {showPw.nxt ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                    </button>
                  </div>
                </label>

                <label>
                  Confirm New Password
                  <div className="pass-wrap">
                    <input
                      type={showPw.cnf ? "text" : "password"}
                      required
                      minLength={4}
                      autoComplete="new-password"
                      value={pwForm.confirmPassword}
                      onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                    />
                    <button
                      type="button"
                      className="pass-toggle"
                      onClick={() => setShowPw({ ...showPw, cnf: !showPw.cnf })}
                      aria-label="Toggle confirm password"
                    >
                      {showPw.cnf ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                    </button>
                  </div>
                </label>

                {pwMsg.text && (
                  <p className={pwMsg.type === "err" ? "err" : "ok-msg"} role="status">
                    {pwMsg.text}
                  </p>
                )}

                <button type="submit" className="btn" style={{ marginTop: "1.2rem" }} disabled={savingPw}>
                  {savingPw ? "Updating Password..." : "Update Password"}
                </button>
              </form>
            </section>
          )}
        </div>
      </div>

      {/* ADD / EDIT DISH MODAL */}
      {dishModal && (
        <div
          className="sheet"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setDishModal(null)}
        >
          <div className="sheet-in adm-modal">
            <button type="button" className="x" onClick={() => setDishModal(null)} aria-label="Close">
              <IconClose size={16} />
            </button>
            <h2>{dishModal.mode === "add" ? "Add New Dish" : `Edit: ${dishModal.data.name}`}</h2>

            <form onSubmit={saveDishModal}>
              <div className="dish-preview-row">
                <img src={dishModal.data.image || "/images/bg-1.jpg"} alt="Dish preview" className="dish-preview-img" />
                <div className="dish-upload-col">
                  <label className="upload-btn">
                    <IconCamera size={15} />
                    <span>{uploading ? "Uploading..." : "Upload Photo"}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handleDishUpload} />
                  </label>
                  <small>Or pick a preset below / paste URL</small>
                </div>
              </div>

              <div className="gallery-strip">
                {GALLERY_IMAGES.map((g) => (
                  <button
                    key={g.url}
                    type="button"
                    className={`gal-thumb ${dishModal.data.image === g.url ? "active" : ""}`}
                    onClick={() => setDishModal({ ...dishModal, data: { ...dishModal.data, image: g.url } })}
                    title={g.label}
                  >
                    <img src={g.url} alt={g.label} />
                  </button>
                ))}
              </div>

              <label>
                Dish Name
                <input
                  required
                  value={dishModal.data.name}
                  onChange={(e) => setDishModal({ ...dishModal, data: { ...dishModal.data, name: e.target.value } })}
                />
              </label>

              <div className="two-col">
                <label>
                  Category
                  <input
                    required
                    list="cat-suggestions"
                    value={dishModal.data.cat}
                    onChange={(e) => setDishModal({ ...dishModal, data: { ...dishModal.data, cat: e.target.value } })}
                  />
                  <datalist id="cat-suggestions">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>

                <label>
                  Price (ETB)
                  <input
                    required
                    type="number"
                    min="0"
                    value={dishModal.data.price}
                    onChange={(e) => setDishModal({ ...dishModal, data: { ...dishModal.data, price: e.target.value } })}
                  />
                </label>
              </div>

              <label>
                Description
                <input
                  value={dishModal.data.desc}
                  onChange={(e) => setDishModal({ ...dishModal, data: { ...dishModal.data, desc: e.target.value } })}
                />
              </label>

              <label>
                Image URL
                <input
                  value={dishModal.data.image}
                  onChange={(e) => setDishModal({ ...dishModal, data: { ...dishModal.data, image: e.target.value } })}
                />
              </label>

              <div className="check-row">
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={dishModal.data.available}
                    onChange={(e) => setDishModal({ ...dishModal, data: { ...dishModal.data, available: e.target.checked } })}
                  />
                  <span>Available today</span>
                </label>
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={dishModal.data.featured}
                    onChange={(e) => setDishModal({ ...dishModal, data: { ...dishModal.data, featured: e.target.checked } })}
                  />
                  <span>Chef&apos;s Pick</span>
                </label>
              </div>

              <button type="submit" className="btn" disabled={savingDish}>
                {savingDish ? "Saving..." : dishModal.mode === "add" ? "Add Dish" : "Save Changes"}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
