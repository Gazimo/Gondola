"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BEAT, BEATS, at } from "@/lib/promoBeat";

// A self-playing walk through the demo, about 40 seconds, made to be screen-recorded.
// It presses the app's real buttons, so what you see is what a captain would see.
type Act = { ch?: number; cap?: string; wait?: number; tap?: string; scroll?: number | string; top?: boolean };

const SCRIPT: Act[] = [
  { ch: 1, cap: "The captain picks when the trip could happen", wait: 2200 },
  { scroll: 260, wait: 1600 },
  { tap: "Next: invite the crew" },
  { cap: "Each rider answers a 2-minute survey", wait: 1800 },
  { scroll: 320, wait: 1600 },
  { tap: "Pick the resort now" },
  { ch: 2, cap: "Gondola ranks resorts for the whole crew", wait: 2400 },
  { scroll: ".votes", cap: "Friends like or dislike a resort", wait: 2400 },
  { ch: 3, cap: "The captain locks it in", tap: "Lock this resort", wait: 2400 },
  { tap: "Start booking" },
  { ch: 4, cap: "Everyone marks what they booked", wait: 1800 },
  { scroll: 300, wait: 1600 },
  { ch: 5, cap: "The crew, as player cards", tap: "tab:Crew", wait: 1700 },
  { top: true, wait: 300 },
  { tap: ".cnav button[aria-label='Next player']", wait: 1400 },
  { tap: ".cnav button[aria-label='Next player']", wait: 1600 },
  { ch: 6, cap: "The whole trip on one page", tap: "tab:Trip", wait: 500 },
  { tap: "Skip to the trip page", wait: 2200 },
  { scroll: 320, wait: 2000 },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const shown = (el: Element) => (el as HTMLElement).offsetParent !== null;

function find(t: string): HTMLElement | null {
  if (t.startsWith("tab:")) return [...document.querySelectorAll<HTMLElement>("nav.tabbar button")].find((b) => b.textContent?.includes(t.slice(4))) || null;
  if (/^[.#\[]/.test(t)) return [...document.querySelectorAll<HTMLElement>(t)].find(shown) || null;
  const scope = document.querySelector(".party") || document;
  return [...scope.querySelectorAll<HTMLElement>("button")].find((b) => shown(b) && b.textContent?.trim().startsWith(t)) || null;
}

export default function Tour() {
  const [phase, setPhase] = useState<"start" | "play" | "end">("start");
  const [cap, setCap] = useState("");
  const [ring, setRing] = useState<{ x: number; y: number; k: number } | null>(null);
  const [prog, setProg] = useState(0);
  const alive = useRef(true);
  // Inside the promo video (/promo) the tour runs in a phone frame: no captions or cards, and it
  // tells the frame which chapter it is on.
  const [embed, setEmbed] = useState(false);
  const post = (m: object) => { try { window.parent.postMessage({ gondola: true, ...m }, location.origin); } catch {} };
  useEffect(() => {
    const e = new URLSearchParams(location.search).has("embed"); setEmbed(e);
    let t: ReturnType<typeof setTimeout> | undefined;
    if (e) { const go = (ev: MessageEvent) => { if (ev.origin === location.origin && ev.data?.gondola && ev.data.play) beats(ev.data.start); }; window.addEventListener("message", go); post({ ready: true }); return () => { window.removeEventListener("message", go); alive.current = false; }; }
    return () => { if (t) clearTimeout(t); alive.current = false; };
  }, []); // eslint-disable-line

  // In the promo frame every step is timed to the music's beat grid, from the start time it sends.
  const beats = (start: number) => {
    setPhase("play");
    BEATS.forEach((a, i) => setTimeout(() => {
      if (!alive.current) return;
      if (a.top) window.scrollTo({ top: 0, behavior: "smooth" });
      if (typeof a.scroll === "number") window.scrollBy({ top: a.scroll, behavior: "smooth" });
      if (typeof a.scroll === "string") document.querySelector(a.scroll)?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (!a.tap) return;
      const el = find(a.tap); if (!el) return;
      const press = () => { if (a.go != null) (window as any).__tourStep?.(a.go); else el.click(); setRing(null); };
      if (a.silent) return press();
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) setRing({ x: r.left + r.width / 2, y: r.top + r.height / 2, k: i });
      setTimeout(press, at(start, a.b + 1) - Date.now());
    }, Math.max(0, at(start, a.b) - Date.now())));
  };

  const play = async (inFrame = false) => {
    setPhase("play"); window.scrollTo({ top: 0 });
    await sleep(500);
    for (let i = 0; i < SCRIPT.length && alive.current; i++) {
      const a = SCRIPT[i];
      setProg((i + 1) / SCRIPT.length);
      if (a.cap) setCap(a.cap);
      if (a.ch && inFrame) post({ ch: a.ch });
      if (a.top) window.scrollTo({ top: 0, behavior: "smooth" });
      if (typeof a.scroll === "number") window.scrollBy({ top: a.scroll, behavior: "smooth" });
      if (typeof a.scroll === "string") document.querySelector(a.scroll)?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (a.tap) {
        const el = find(a.tap);
        if (el) {
          if (!el.closest(".tabbar,.actbar,.party,.cnav")) { el.scrollIntoView({ block: "center", behavior: "smooth" }); await sleep(700); }
          const b = el.getBoundingClientRect();
          if (b.bottom > 0 && b.top < innerHeight) setRing({ x: b.left + b.width / 2, y: b.top + b.height / 2, k: i });
          await sleep(450); el.click(); await sleep(250); setRing(null);
        }
      }
      await sleep(a.wait ?? 900);
    }
    if (alive.current) { setCap(""); setPhase("end"); if (inFrame) post({ end: true }); }
  };

  return (
    <>
      {phase === "play" && <div className="tour-shield" aria-hidden="true" />}
      {phase === "play" && <div className="tour-prog" style={{ width: `${prog * 100}%` }} />}
      {phase === "play" && cap && !embed && <div className="tour-cap" key={cap} role="status">{cap}</div>}
      {ring && <i className={`tour-ring${embed ? " beat" : ""}`} key={ring.k} style={{ left: ring.x, top: ring.y }} />}
      {phase !== "play" && !embed && (
        <div className="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-t">
          <div className="box">
            <div className="brand big" id="tour-t">Gon<span>dola</span></div>
            {phase === "start" ? <>
              <p className="lead">Plan the ski trip with your crew. A 40-second tour.</p>
              <button className="btn" type="button" onClick={() => play()}>▶ Play the tour</button>
            </> : <>
              <p className="tagline">The ski trip that actually happens.</p>
              <p className="lead">8 friends. 1 plan. 0 drama.</p>
              <p className="what">Group ski-trip planner · Free</p>
              <div className="row">
                <Link className="btn" href="/login?next=/new">Start a trip</Link>
                <Link className="btn ghost" href="/demo">Try it yourself</Link>
                <button className="btn ghost" type="button" onClick={() => location.reload()}>Play again</button>
              </div>
            </>}
          </div>
        </div>
      )}
    </>
  );
}
