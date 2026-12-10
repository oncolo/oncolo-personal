"use client";
import { useState } from "react";
import { IconEye, IconEyeOff } from "@/components/Icons";

const BG_LOGOS = [
  { cls: "l1" },
  { cls: "l2" },
  { cls: "l3" },
  { cls: "l4" },
  { cls: "l5" },
  { cls: "l6" },
];

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function go(ev) {
    ev.preventDefault();
    if (loading) return;
    setErr("");
    setLoading(true);
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (r.ok) {
        location.href = "/admin";
      } else {
        const d = await r.json();
        setErr(d.error || "Invalid username or password");
      }
    } catch {
      setErr("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <div className="login-bg-stage" aria-hidden="true">
        <div className="login-glow" />
        <img src="/images/logo/logo-hero.png" alt="" className="login-logo-center" />
        {BG_LOGOS.map((item) => (
          <img
            key={item.cls}
            src="/images/logo/logo-hero.png"
            alt=""
            className={`login-float-logo ${item.cls}`}
          />
        ))}
      </div>

      <form onSubmit={go} className="login-card">
        <img src="/images/logo/logo-tight.png" alt="Gursha logo" className="login-logo" />
        <h1>Admin Portal</h1>
        <p className="login-sub">Sign in with your username and password to manage Gursha.</p>

        <label>
          Username
          <input
            type="text"
            required
            autoFocus
            autoComplete="username"
            placeholder="Enter username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>

        <label>
          Password
          <div className="pass-wrap">
            <input
              type={showPass ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="pass-toggle"
              onClick={() => setShowPass((s) => !s)}
              aria-label={showPass ? "Hide password" : "Show password"}
            >
              {showPass ? <IconEyeOff size={16} /> : <IconEye size={16} />}
            </button>
          </div>
        </label>

        {err && <p className="err" role="alert">{err}</p>}

        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </button>

        <a href="/" className="login-back">
          ← Back to Storefront
        </a>
      </form>
    </main>
  );
}
