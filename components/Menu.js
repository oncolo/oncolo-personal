"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import HeroBg from "@/components/HeroBg";
import { IconCheck, IconClose, IconStar, IconThumbUp, IconThumbDown, IconMessageCircle } from "@/components/Icons";

const CART_KEY = "gursha_cart_v1";

export default function Menu({ items, settings = {} }) {
  const isOpen = settings.isOpen !== false;
  const deliveryEnabled = settings.deliveryEnabled !== false;
  const deliveryFee = Math.max(0, Number(settings.deliveryFee) || 0);
  const cats = [...new Set(items.map((i) => i.cat))];
  const [cat, setCat] = useState("All");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState({});
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", type: "pickup", address: "", note: "" });
  const [done, setDone] = useState(null);
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);

  const [reactions, setReactions] = useState({});
  const [reviewModal, setReviewModal] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewBody, setReviewBody] = useState("");
  const [sendingReview, setSendingReview] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const valid = {};
        for (const item of items) {
          if (item.available && parsed[item.id] > 0) {
            valid[item.id] = Math.min(50, Number(parsed[item.id]) || 1);
          }
        }
        setCart(valid);
      }
    } catch {
      // Ignore storage errors
    }
    setHydrated(true);
  }, [items]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!open && !done) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        setDone(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, done]);

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2200);
  };

  const loadReactions = useCallback(async (menuItems) => {
    const results = await Promise.all(
      menuItems.map((i) => fetch(`/api/reactions?menu_id=${i.id}`).then((r) => r.json()))
    );
    const map = {};
    menuItems.forEach((i, idx) => { map[i.id] = results[idx]; });
    setReactions(map);
  }, []);

  useEffect(() => { if (items.length) loadReactions(items); }, [items, loadReactions]);

  const handleReaction = async (item, type) => {
    const r = await fetch("/api/reactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menu_id: item.id, type }),
    });
    const d = await r.json();
    setReactions((prev) => ({ ...prev, [item.id]: d }));
  };

  const openReviews = async (item) => {
    setReviewModal({ item });
    setReviewBody("");
    const r = await fetch(`/api/reviews?menu_id=${item.id}`);
    setReviews(await r.json());
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewBody.trim() || !reviewModal) return;
    setSendingReview(true);
    try {
      const r = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menu_id: reviewModal.item.id, menu_name: reviewModal.item.name, body: reviewBody }),
      });
      if (r.ok) {
        setReviewBody("");
        const updated = await fetch(`/api/reviews?menu_id=${reviewModal.item.id}`);
        setReviews(await updated.json());
        showToast("Review submitted!");
      }
    } finally {
      setSendingReview(false);
    }
  };

  const q = query.trim().toLowerCase();
  const list = items.filter((i) => {
    const matchCat = cat === "All" || i.cat === cat;
    const matchQ = !q || i.name.toLowerCase().includes(q) || (i.desc || "").toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const catCounts = items.reduce((acc, i) => {
    acc[i.cat] = (acc[i.cat] || 0) + 1;
    return acc;
  }, {});

  const lines = items.filter((i) => cart[i.id] > 0);
  const count = lines.reduce((s, i) => s + cart[i.id], 0);
  const subtotal = lines.reduce((s, i) => s + cart[i.id] * i.price, 0);
  const activeDeliveryFee = deliveryEnabled && f.type === "delivery" ? deliveryFee : 0;
  const total = subtotal + activeDeliveryFee;

  const updateQty = (item, delta) => {
    setCart((c) => {
      const nextQty = Math.max(0, Math.min(50, (c[item.id] || 0) + delta));
      const next = { ...c };
      if (!nextQty) delete next[item.id];
      else next[item.id] = nextQty;
      return next;
    });
    if (delta > 0) showToast(`"${item.name}" added to cart`);
  };

  const removeLine = (id) => {
    setCart((c) => {
      const next = { ...c };
      delete next[id];
      return next;
    });
  };

  const clearCart = () => setCart({});

  async function send(e) {
    e.preventDefault();
    if (sending || lines.length === 0) return;
    setErr("");
    setSending(true);
    try {
      const snapshot = lines.map((i) => ({ name: i.name, qty: cart[i.id], sum: i.price * cart[i.id] }));
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, items: lines.map((i) => ({ id: i.id, qty: cart[i.id] })) }),
      });
      const d = await r.json();
      if (!r.ok) {
        setErr(d.error || "Could not place order");
        return;
      }
      setDone({ ...d, items: snapshot, type: f.type });
      setCart({});
    } catch {
      setErr("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="menu" className="menu-band">
      <HeroBg variant="menu" showControls={false} />

      <div className="menu">
        {!isOpen && (
          <div className="closed-banner" role="status">
            <strong>Online Ordering Paused</strong> — {settings.closedMessage || "We are currently closed for online orders."}
          </div>
        )}

        <div className="menu-head">
          <div>
            <h2>Today&apos;s Menu</h2>
            <p className="menu-sub">Freshly prepared traditional dishes and drinks</p>
          </div>
          <button
            type="button"
            className="cart-pill"
            onClick={() => {
              setOpen(true);
              setDone(null);
            }}
            aria-label={`Open cart (${count} items)`}
          >
            <span>Cart</span>
            <b>{count}</b>
          </button>
        </div>

        <div className="menu-toolbar">
          <div className="search-wrap">
            <input
              type="search"
              className="search-input"
              placeholder="Search dishes... (e.g. Doro, Kitfo, Coffee)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search menu"
            />
            {query && (
              <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">
                <IconClose size={14} />
              </button>
            )}
          </div>

          <nav className="tabs" aria-label="Dish categories">
            <button type="button" aria-pressed={cat === "All"} onClick={() => setCat("All")}>
              All ({items.length})
            </button>
            {cats.map((c) => (
              <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {c} ({catCounts[c] || 0})
              </button>
            ))}
          </nav>
        </div>

        {list.length === 0 ? (
          <div className="empty-state">
            <p>No dishes found matching &ldquo;{query}&rdquo;.</p>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setQuery("");
                setCat("All");
              }}
            >
              Show All Dishes
            </button>
          </div>
        ) : (
          <ul className="menu-grid">
            {list.map((i) => {
              const qty = cart[i.id] || 0;
              return (
                <li key={i.id} className={`menu-card${!i.available ? " off" : ""}${qty > 0 ? " in-cart" : ""}`}>
                  <div className="card-media">
                    <img
                      className="card-img"
                      src={i.image || "/images/bg-1.jpg"}
                      alt={i.name}
                      loading="lazy"
                    />
                    <div className="card-badges">
                      <span className="cat-tag">{i.cat}</span>
                      {i.featured && i.available && (
                        <span className="status-tag feat">
                          <IconStar filled size={12} /> Chef&apos;s Pick
                        </span>
                      )}
                      {!i.available ? (
                        <span className="status-tag sold">Sold Out</span>
                      ) : qty > 0 ? (
                        <span className="status-tag added">In Cart · {qty}</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="card-body">
                    <div className="card-title">
                      <h3>{i.name}</h3>
                      <b className="price">{i.price} ETB</b>
                    </div>

                    <p className="card-desc">{i.desc}</p>

                    {hydrated && (
                    <div className="card-reactions">
                      <button type="button" className={`react-btn like${reactions[i.id]?.userReaction === "like" ? " active" : ""}`} onClick={() => handleReaction(i, "like")} aria-label="Like">
                        <IconThumbUp size={14} /> <span>{reactions[i.id]?.likes || 0}</span>
                      </button>
                      <button type="button" className={`react-btn dislike${reactions[i.id]?.userReaction === "dislike" ? " active" : ""}`} onClick={() => handleReaction(i, "dislike")} aria-label="Dislike">
                        <IconThumbDown size={14} /> <span>{reactions[i.id]?.dislikes || 0}</span>
                      </button>
                      <button type="button" className="react-btn comment" onClick={() => openReviews(i)} aria-label="Reviews">
                        <IconMessageCircle size={14} /> <span>Review</span>
                      </button>
                    </div>
                    )}

                    {i.available && (
                      <div className="card-actions">
                        {qty > 0 ? (
                          <div className="qty">
                            <button type="button" aria-label={`Decrease ${i.name}`} onClick={() => updateQty(i, -1)}>
                              −
                            </button>
                            <span>{qty}</span>
                            <button type="button" aria-label={`Increase ${i.name}`} onClick={() => updateQty(i, 1)}>
                              +
                            </button>
                          </div>
                        ) : (
                          <button type="button" className="add-btn" onClick={() => updateQty(i, 1)}>
                            + Add to Cart
                          </button>
                        )}
                        {qty > 0 && <span className="line-sub">{qty * i.price} ETB</span>}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {toast && (
          <div className="toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}

        {reviewModal && (
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setReviewModal(null)}>
            <div className="sheet-in review-sheet">
              <button type="button" className="x" onClick={() => setReviewModal(null)} aria-label="Close"><IconClose size={16} /></button>
              <div className="review-header">
                <img src={reviewModal.item.image || "/images/bg-1.jpg"} alt={reviewModal.item.name} className="review-dish-img" />
                <div>
                  <h2>{reviewModal.item.name}</h2>
                  <div className="review-reactions-summary">
                    <span><IconThumbUp size={14} /> {reactions[reviewModal.item.id]?.likes || 0}</span>
                    <span><IconThumbDown size={14} /> {reactions[reviewModal.item.id]?.dislikes || 0}</span>
                  </div>
                </div>
              </div>
              <form onSubmit={submitReview} className="review-form">
                <textarea placeholder="ስለዚህ ምግብ ምን ይሰማዎታል? (What do you think about this dish?)" value={reviewBody} onChange={(e) => setReviewBody(e.target.value)} maxLength={300} rows={3} required />
                <div className="review-form-foot">
                  <small>{reviewBody.length}/300</small>
                  <button type="submit" className="btn" disabled={sendingReview || !reviewBody.trim()}>
                    {sendingReview ? "Sending..." : "Submit Review"}
                  </button>
                </div>
              </form>
              <div className="review-list">
                {reviews.length === 0 ? (
                  <p className="review-empty">No reviews yet. Be the first!</p>
                ) : (
                  reviews.map((rv) => (
                    <div key={rv.id} className="review-item">
                      <p>{rv.body}</p>
                      <small>{new Date(rv.at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}</small>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {count > 0 && !open && !done && (
          <button
            type="button"
            className="bar"
            onClick={() => {
              setOpen(true);
              setDone(null);
            }}
          >
            <span>View Order · {count} {count === 1 ? "item" : "items"}</span>
            <b>{total} ETB →</b>
          </button>
        )}

        {(open || done) && (
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setOpen(false);
                setDone(null);
              }
            }}
          >
            <div className="sheet-in">
              <button
                type="button"
                className="x"
                onClick={() => {
                  setOpen(false);
                  setDone(null);
                }}
                aria-label="Close"
              >
                <IconClose size={16} />
              </button>

              {done ? (
                <div className="done-box">
                  <div className="done-icon" aria-hidden="true">
                    <IconCheck size={28} />
                  </div>
                  <h2>Order Received!</h2>
                  <p className="done-no">
                    Order <b>#{done.no}</b>
                  </p>
                  <div className="done-summary">
                    {done.items?.map((item, idx) => (
                      <div className="line" key={idx}>
                        <span>{item.name} × {item.qty}</span>
                        <b>{item.sum} ETB</b>
                      </div>
                    ))}
                    {done.deliveryFee > 0 && (
                      <div className="line">
                        <span>Delivery Fee</span>
                        <b>{done.deliveryFee} ETB</b>
                      </div>
                    )}
                    <div className="line sum">
                      <span>Total</span>
                      <b>{done.total} ETB</b>
                    </div>
                  </div>
                  <p className="done-note">
                    {done.type === "delivery"
                      ? "We'll call you when your order is out for delivery."
                      : "We'll call you as soon as your order is ready for pickup."}
                  </p>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setOpen(false);
                      setDone(null);
                    }}
                  >
                    Done
                  </button>
                </div>
              ) : lines.length === 0 ? (
                <div className="empty-cart">
                  <h2>Your cart is empty</h2>
                  <p>Pick your favorite dishes from the menu to start an order.</p>
                  <button type="button" className="btn" onClick={() => setOpen(false)}>
                    Browse Menu
                  </button>
                </div>
              ) : (
                <form onSubmit={send}>
                  <div className="sheet-head">
                    <h2>Your Order</h2>
                    <button type="button" className="clear-link" onClick={clearCart}>
                      Clear Cart
                    </button>
                  </div>

                  <div className="cart-lines">
                    {lines.map((i) => (
                      <div className="cart-line" key={i.id}>
                        <img className="cart-line-img" src={i.image || "/images/bg-1.jpg"} alt={i.name} />
                        <div className="cart-line-info">
                          <strong>{i.name}</strong>
                          <small>{i.price} ETB</small>
                        </div>
                        <div className="cart-line-ctrl">
                          <button type="button" aria-label={`Decrease ${i.name}`} onClick={() => updateQty(i, -1)}>
                            −
                          </button>
                          <span>{cart[i.id]}</span>
                          <button type="button" aria-label={`Increase ${i.name}`} onClick={() => updateQty(i, 1)}>
                            +
                          </button>
                          <button
                            type="button"
                            className="rm"
                            aria-label={`Remove ${i.name}`}
                            onClick={() => removeLine(i.id)}
                          >
                            <IconClose size={13} />
                          </button>
                        </div>
                        <b className="cart-line-sum">{i.price * cart[i.id]} ETB</b>
                      </div>
                    ))}
                  </div>

                  {activeDeliveryFee > 0 && (
                    <div className="line">
                      <span>Delivery Fee</span>
                      <b>{activeDeliveryFee} ETB</b>
                    </div>
                  )}

                  <div className="line sum">
                    <span>Total ({count} {count === 1 ? "item" : "items"})</span>
                    <b>{total} ETB</b>
                  </div>

                  <label>
                    Name
                    <input
                      required
                      placeholder="Enter your full name"
                      value={f.name}
                      onChange={(e) => setF({ ...f, name: e.target.value })}
                    />
                  </label>
                  <label>
                    Phone
                    <input
                      required
                      inputMode="tel"
                      placeholder="09..."
                      value={f.phone}
                      onChange={(e) => setF({ ...f, phone: e.target.value })}
                    />
                  </label>

                  <div className="seg" role="group" aria-label="Order fulfillment">
                    <button type="button" aria-pressed={f.type === "pickup"} onClick={() => setF({ ...f, type: "pickup" })}>
                      Pickup
                    </button>
                    {deliveryEnabled && (
                      <button type="button" aria-pressed={f.type === "delivery"} onClick={() => setF({ ...f, type: "delivery" })}>
                        Delivery{deliveryFee > 0 ? ` (+${deliveryFee} ETB)` : ""}
                      </button>
                    )}
                  </div>

                  {deliveryEnabled && f.type === "delivery" && (
                    <label>
                      Delivery Address
                      <input
                        required
                        placeholder="Neighborhood, building, or landmark"
                        value={f.address}
                        onChange={(e) => setF({ ...f, address: e.target.value })}
                      />
                    </label>
                  )}

                  <label>
                    Note (optional)
                    <input
                      placeholder="e.g. extra mitmita on the side..."
                      value={f.note}
                      onChange={(e) => setF({ ...f, note: e.target.value })}
                    />
                  </label>

                  {err && <p className="err">{err}</p>}
                  <button className="btn" type="submit" disabled={sending || !isOpen}>
                    {!isOpen ? "Ordering Currently Closed" : sending ? "Placing Order..." : `Place Order (${total} ETB)`}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
