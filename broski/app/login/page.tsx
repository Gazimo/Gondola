"use client";
import { browserClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function Login() {
  const next = useSearchParams().get("next") || "/";
  const sb = browserClient();
  const go = () => sb?.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
  return (
    <div className="wrap">
      <Link className="brand" href="/">Gon<span>dola</span></Link>
      <div className="panel" style={{ maxWidth: 420 }}>
        <h2>Sign in</h2>
        {sb ? <button className="btn" onClick={go}>Continue with Google</button> : <p className="hint">Sign-in isn&apos;t configured on this deployment. <Link href="/demo">Try the demo</Link>.</p>}
      </div>
    </div>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
