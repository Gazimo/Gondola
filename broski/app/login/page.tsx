"use client";
import { browserClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { track } from "@/lib/track";

// Remembers which way a sign-in started, so the next page can report it finished (see AuthEvents).
const started = (method: string) => { try { localStorage.setItem("gondola-signin", method); } catch {} track("sign_in_started", { method }); };

const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";
// Email sign-in links wait for a custom mail sender (the built-in one sends only a few an hour).
const EMAIL = process.env.NEXT_PUBLIC_EMAIL_SIGNIN === "1" || !GOOGLE;

function Login() {
  const raw = useSearchParams().get("next") || "/";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  const router = useRouter();
  const sb = browserClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [err, setErr] = useState("");
  const redirectTo = () => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const meta = name.trim() ? { full_name: name.trim().slice(0, 40) } : undefined;

  const quick = async () => {
    if (!sb) return;
    if (!name.trim()) return;
    setState("busy"); setErr(""); started("name");
    const { error } = await sb.auth.signInAnonymously({ options: { data: meta } });
    if (error) { setState("idle"); setErr(EMAIL ? "Quick join is switched off on this deployment. Use the email link instead." : "Quick join is switched off right now. Try Continue with Google."); return; }
    try { localStorage.removeItem("gondola-signin"); } catch {}
    track("sign_in_completed", { method: "name" });
    router.replace(next); router.refresh();
  };
  const magic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb || !/^\S+@\S+\.\S+$/.test(email)) return;
    setState("busy"); setErr(""); started("email");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo(), data: meta } });
    if (error) { setState("idle"); setErr(/rate|limit/i.test(error.message) ? "Too many emails for now. Try again in a while, or use quick join." : "Couldn't send the link to that address. Try quick join instead."); return; }
    setState("sent");
  };
  const google = () => { started("google"); return sb?.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } }); };

  return (
    <div className="wrap">
      <Link className="brand" href="/">Gon<span>dola</span></Link>
      <div className="panel" style={{ maxWidth: 460 }}>
        <h2>{next.startsWith("/join/") ? "Join the trip" : "Sign in"}</h2>
        {!sb ? <p className="hint">Sign-in isn&apos;t configured on this deployment. <Link href="/demo">Try the demo</Link>.</p>
          : state === "sent" ? <p>Check your inbox at <b>{email}</b> and tap the link. You can close this tab.</p>
          : (
            <>
              {GOOGLE && <>
                <button className="btn gbtn" type="button" onClick={google}><span aria-hidden>G</span> Continue with Google</button>
                <div className="or"><span>or just your name, on this device</span></div>
              </>}
              <form className="sec" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); quick(); }}>
                <label className="fld"><span>What does your crew call you?</span>
                  <input className="field" autoFocus autoComplete="nickname" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Max" /></label>
                <button className="btn" type="submit" disabled={state === "busy" || !name.trim()}>{state === "busy" ? "One sec…" : next.startsWith("/join/") ? "Join the trip" : "Continue"}</button>
                {err && <p className="hint" role="alert" style={{ color: "var(--red)", margin: 0 }}>{err}</p>}
              </form>
              <p className="hint" style={{ margin: 0 }}>By continuing you agree that your trip data is shared with your crew. <Link href="/privacy">Privacy</Link></p>
              {EMAIL && <details className="more">
                <summary>Use Gondola on more than one device? Sign in with email</summary>
                <form className="sec" style={{ gap: 10, marginTop: 10 }} onSubmit={magic}>
                  <label className="fld"><span>Email</span>
                    <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
                  <button className="btn ghost" type="submit" disabled={state === "busy" || !email}>Email me a sign-in link</button>
                  <p className="hint" style={{ margin: 0 }}>Open the link on this same device. The first email may be titled &quot;Confirm your signup&quot;.</p>
                </form>
              </details>}
            </>
          )}
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
