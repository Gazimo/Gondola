"use client";
import { useEffect, useRef, useState } from "react";
import Loader from "@/components/Loader";
import { createTrip } from "./actions";

// Starts the trip as soon as the page opens (a real visit, not a link prefetch), then goes straight to it.
export default function Start() {
  const once = useRef(false);
  const [err, setErr] = useState("");
  const go = () => { createTrip().then((r) => { if (r?.error) setErr(r.error); }).catch(() => {}); };
  useEffect(() => { if (once.current) return; once.current = true; go(); }, []);
  if (err) return (
    <div className="wrap"><div className="panel" style={{ maxWidth: 480 }}>
      <h2>Couldn&apos;t start the trip</h2><p className="hint">{err}</p>
      <button className="btn" type="button" onClick={() => { setErr(""); go(); }}>Try again</button>
    </div></div>
  );
  return <Loader label="Starting your trip" />;
}
