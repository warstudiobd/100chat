"use client";

import { useState } from "react";
import { useAuth } from "./AuthProvider";
import type { SocialLinks } from "@/lib/types";

export function Header({
  brand,
  social,
}: {
  brand: string;
  social: SocialLinks;
}) {
  const { user, token, login, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    let res;
    if (mode === "login") {
      res = await login(username, password);
    } else {
      res = await fetch("/api/user/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      }).then(async (r) => {
        const j = await r.json();
        if (!r.ok) return { ok: false, error: j.message };
        // auto-login after register
        const lr = await login(username, password);
        return lr;
      });
    }
    setBusy(false);
    if (!res.ok) setError(res.error || "Something went wrong");
    else {
      setOpen(false);
      setUsername("");
      setPassword("");
    }
  }

  return (
    <header className="header">
      <div className="container header-inner">
        <a href="/" className="brand">
          {brand}<span className="dot">.</span>game
        </a>
        <div className="header-spacer" />
        {social.whatsapp && <a className="social-link" href={social.whatsapp} target="_blank" rel="noreferrer" title="WhatsApp">💬</a>}
        {social.facebook && <a className="social-link" href={social.facebook} target="_blank" rel="noreferrer" title="Facebook">📘</a>}

        {token && user ? (
          <>
            <span className="wallet-pill">৳ {user.wallet.balance.toLocaleString()}</span>
            <button className="btn ghost" onClick={logout}>Logout</button>
          </>
        ) : (
          <button className="btn" onClick={() => { setOpen(true); setError(null); }}>
            লগইন
          </button>
        )}
      </div>

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{mode === "login" ? "লগইন" : "রেজিস্টার"}</h3>
            <p className="modal-foot">ডেমো শুধুমাত্র পরীক্ষার জন্য। আসল পাসওয়ার্ড ব্যবহার করবেন না।</p>
            <div className="field">
              <label>Username</label>
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="demo" />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>
            {error && <div className="modal-error">{error}</div>}
            <button className="btn" style={{ width: "100%" }} disabled={busy} onClick={submit}>
              {busy ? "..." : mode === "login" ? "লগইন" : "রেজিস্টার"}
            </button>
            <div className="modal-foot">
              {mode === "login" ? (
                <>নতুন? <a onClick={() => { setMode("register"); setError(null); }}>রেজিস্টার করুন</a></>
              ) : (
                <>অ্যাকাউন্ট আছে? <a onClick={() => { setMode("login"); setError(null); }}>লগইন করুন</a></>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
