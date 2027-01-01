"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/client";
import { Face } from "./Crew";

const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";
// Email sign-in links wait for a custom mail sender (the built-in one sends only a few an hour).
const EMAIL = process.env.NEXT_PUBLIC_EMAIL_SIGNIN === "1" || !GOOGLE;

export type U = { name: string; email?: string; anon: boolean };

// The signed-in rider's menu in the top bar: who you are, keep your account on other devices, sign out.
export default function AccountMenu({ next, initial, children, face }: { next?: string; initial?: U | null; children?: React.ReactNode; face?: string }) {
  const sb = browserClient();
  const [u, setU] = useState<U | null | undefined>(initial);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!sb) { setU(null); return; }
    sb.auth.getUser().then(({ data }) => {
      const x: any = data.user;
      setU(x ? { name: x.user_metadata?.full_name || x.email?.split("@")[0] || "You", email: x.email || undefined, anon: !!x.is_anonymous } : null);
    });
  }, [sb]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  if (!sb || u === undefined) return null;
  if (!u) return <Link className="btn ghost small" href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link>;

  const addEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setMsg("That doesn't look like an email address."); return; }
    const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(location.pathname)}` });
    setMsg(error ? (/rate|limit/i.test(error.message) ? "Too many emails right now. Try again later." : error.message) : `Check ${email} and tap the link. Then sign in with it on any device.`);
  };
  const linkGoogle = async () => {
    const { error } = await sb.auth.linkIdentity({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(location.pathname)}` } });
    if (error) setMsg(/already|exists|linked/i.test(error.message) ? "That Google account already has its own Gondola sign-in. Sign out and continue with Google instead." : error.message);
  };
  const signOut = async () => {
    if (u.anon && !confirm(`You joined with just a name, so signing out loses your trips on this device unless you ${EMAIL ? "add an email" : "keep them with Google"} first. Sign out anyway?`)) return;
    await sb.auth.signOut(); location.href = "/";
  };

  return (
    <details className="menu" ref={ref}>
      <summary aria-label={children ? "Your account and trip settings" : "Your account"}><Face src={face} name={u.name} /><span className="mname">{u.name}</span></summary>
      <div className="pop">
        <div className="me"><Face src={face} name={u.name} /><div><b>{u.name}</b><div className="hint">{u.anon ? "Signed in on this device only" : u.email}</div></div></div>
        <Link className="mrow" href="/trips">Your trips</Link>
        <Link className="mrow" href="/new">New trip</Link>
        {children}
        {u.anon && GOOGLE && <button className="btn small" type="button" onClick={linkGoogle}>Keep my trips with Google</button>}
        {u.anon && EMAIL && (
          <form className="col" onSubmit={addEmail}>
            <label className="fld"><span>{GOOGLE ? "Or use your email" : "Use Gondola on your other devices"}</span>
              <input className="field" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className={GOOGLE ? "btn ghost small" : "btn small"} type="submit" disabled={!email}>Send me a sign-in link</button>
          </form>
        )}
        <button className="mrow" type="button" onClick={signOut}>Sign out</button>
        {msg && <div className="hint" role="status">{msg}</div>}
      </div>
    </details>
  );
}
