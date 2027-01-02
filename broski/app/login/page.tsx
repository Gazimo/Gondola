"use client";
import { browserClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { track } from "@/lib/track";

// Remembers which way a sign-in started, so the next page can report it finished (see AuthEvents).
const started = (method: string) => { try { localStorage.setItem("gondola-signin", method); } catch {} track("sign_in_started", { method }); };

const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";
// Sign in with Google or an email link. Name-only sign-in is gone (Jan 2): it kept trips on one device only.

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

  const magic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb || !/^\S+@\S+\.\S+$/.test(email)) return;
    setState("busy"); setErr(""); started("email");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo(), data: meta } });
    if (error) { setState("idle"); setErr(/rate|limit/i.test(error.message) ? `Too many sign-in emails right now. Try again in a while${GOOGLE ? ", or continue with Google" : ""}.` : "Couldn't send the link to that address. Check it and try again."); return; }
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
                <div className="or"><span>or with your email</span></div>
              </>}
              <form className="sec" style={{ gap: 12 }} onSubmit={magic}>
                <label className="fld"><span>What does your crew call you?</span>
                  <input className="field" autoComplete="nickname" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Max" /></label>
                <label className="fld"><span>Email</span>
                  <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
                <button className={GOOGLE ? "btn ghost" : "btn"} type="submit" disabled={state === "busy" || !email || !name.trim()}>{state === "busy" ? "Sending…" : "Email me a sign-in link"}</button>
                {err && <p className="hint" role="alert" style={{ color: "var(--red)", margin: 0 }}>{err}</p>}
              </form>
              <p className="hint" style={{ margin: 0 }}>By continuing you agree that your trip data is shared with your crew. <Link href="/privacy">Privacy</Link></p>
            </>
          )}
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
