"use client";
import { browserClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";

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
    if (!name.trim()) { setErr("Type the name your crew knows you by."); return; }
    setState("busy"); setErr("");
    const { error } = await sb.auth.signInAnonymously({ options: { data: meta } });
    if (error) { setState("idle"); setErr("Quick join is switched off on this deployment. Use the email link instead."); return; }
    router.replace(next); router.refresh();
  };
  const magic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb || !/^\S+@\S+\.\S+$/.test(email)) return;
    setState("busy"); setErr("");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo(), data: meta } });
    if (error) { setState("idle"); setErr(/rate|limit/i.test(error.message) ? "Too many emails for now. Try again in a while, or use quick join." : "Couldn't send the link to that address. Try quick join instead."); return; }
    setState("sent");
  };
  const google = () => sb?.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });

  return (
    <div className="wrap">
      <Link className="brand" href="/">Gon<span>dola</span></Link>
      <div className="panel" style={{ maxWidth: 460 }}>
        <h2>{next.startsWith("/join/") ? "Join the trip" : "Sign in"}</h2>
        {!sb ? <p className="hint">Sign-in isn&apos;t configured on this deployment. <Link href="/demo">Try the demo</Link>.</p>
          : state === "sent" ? <p>Check your inbox at <b>{email}</b> and tap the link. You can close this tab.</p>
          : (
            <form className="sec" style={{ gap: 12 }} onSubmit={magic}>
              <label className="fld"><span>Your name</span>
                <input className="field" autoComplete="nickname" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Max" /></label>
              <button className="btn" type="button" onClick={quick} disabled={state === "busy"}>Continue on this device</button>
              <p className="hint" style={{ margin: 0 }}>No password or email. You stay signed in on this browser.</p>
              <div className="or"><span>or sign in with email, to use any device</span></div>
              <label className="fld"><span>Email</span>
                <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
              <button className="btn ghost" type="submit" disabled={state === "busy" || !email}>Email me a sign-in link</button>
              {GOOGLE && <button className="btn ghost" type="button" onClick={google}>Continue with Google</button>}
              {err && <p className="hint" role="alert" style={{ color: "var(--red)", margin: 0 }}>{err}</p>}
            </form>
          )}
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
