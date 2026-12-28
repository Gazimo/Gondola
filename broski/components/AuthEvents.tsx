"use client";
import { useEffect } from "react";
import { browserClient } from "@/lib/supabase/client";
import { track } from "@/lib/track";

// Reports a finished sign-in once, on the first page that has a session after the login page
// started one. Sends only the method (google, email or name), never who signed in.
export default function AuthEvents() {
  useEffect(() => {
    let method: string | null = null;
    try { method = localStorage.getItem("gondola-signin"); } catch {}
    const sb = browserClient();
    if (!method || !sb || location.pathname.startsWith("/login")) return;
    sb.auth.getSession().then(({ data }) => {
      if (!data.session) return;
      try { localStorage.removeItem("gondola-signin"); } catch {}
      track("sign_in_completed", { method: method! });
    });
  }, []);
  return null;
}
