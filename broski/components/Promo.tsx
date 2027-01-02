"use client";
import Icon from "./Icon";
import { useEffect, useRef, useState } from "react";
import { BEAT, INTRO, CHAPTERS, CARDS, CHAT, CHAT_COUNT, APP_START, APP_END, LAST, at } from "@/lib/promoBeat";

// A 9:16 promo stage for recording: the self-playing tour runs inside a phone frame on a dark
// mountain background, with headlines that land on the beat. Recorded at 540x960 CSS pixels, 2x.

export default function Promo() {
  const [beat, setBeat] = useState(-99);
  const frame = useRef<HTMLIFrameElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || !e.data?.gondola || !e.data.ready || started.current) return;
      started.current = true;
      const start = Date.now() + 800;
      (window as any).__promoStart = start;
      frame.current?.contentWindow?.postMessage({ gondola: true, play: true, start }, location.origin);
      timers.push(setTimeout(() => setBeat(-INTRO), start - Date.now()));
      for (let b = Math.ceil(-INTRO); b <= LAST; b++) timers.push(setTimeout(() => {
        setBeat(b);
      }, at(start, b) - Date.now()));
    };
    window.addEventListener("message", on);
    return () => { window.removeEventListener("message", on); timers.forEach(clearTimeout); };
  }, []);

  const phase = beat < APP_START ? "intro" : beat < APP_END ? "app" : "end";
  const said = CHAT.filter(([b]) => b <= beat && beat < 0);
  const ci = phase === "app" ? CARDS.reduce((k, c, i) => (c.b <= beat ? i : k), 0) : -1;
  const c = ci >= 0 ? CARDS[ci] : null;
  const titleState = !c ? "" : beat < c.out ? "in" : beat < c.out + 1 ? "out" : "";
  // ?scale=2 draws the 540x960 stage at 1080x1920 for a sharp recording.
  const [scale, setScale] = useState(1);
  useEffect(() => { const n = Number(new URLSearchParams(location.search).get("scale")); if (n > 0 && n <= 4) setScale(n); }, []);
  const vars = { "--beat": `${BEAT}ms`, transform: scale !== 1 ? `scale(${scale})` : undefined, transformOrigin: "0 0" } as React.CSSProperties;
  return (
    <div className="promo">
      <div className="pm-stage" style={vars}>
        <Mountains />
        <div className="pm-snow" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.53) % 6}s`, animationDuration: `${6 + (i % 5)}s`, opacity: 0.25 + ((i * 13) % 50) / 100 }} />)}</div>

        <div className={`pm-intro${phase === "intro" && beat > -99 ? " on" : ""}`}>
          <h1>{beat > -99 && <span className="soft">Planning a ski trip with friends?</span>}{beat >= 0 && <b className="slam big">It&apos;s tricky.</b>}</h1>
          {beat < 0 && said.length > 0 && <>
            <p className="pm-chatcount" key={said.length}><Icon name="chat" size={14} /> {CHAT_COUNT[said.length - 1]} messages</p>
            <div className="pm-chat">{said.slice(-6).map(([b, t]) => <span key={b} className={`bub ${CHAT.findIndex((x) => x[0] === b) % 2 ? "br" : "bl"}`}>{t}</span>)}</div>
          </>}
        </div>

        <div className={`pm-phone${phase === "app" ? " on" : ""}`}>
          <div className="pm-zoom">
            <div className="pm-bezel">
              <div className="pm-screen">
                <iframe ref={frame} src="/tour?embed" title="Gondola" tabIndex={-1} />
                <i className={`pm-dim${titleState === "in" ? " on" : ""}`} />
                <i className="pm-island" />
              </div>
            </div>
          </div>
        </div>
        {phase === "app" && c && titleState && (
          <div className={`pm-over ${titleState}`} key={`h${ci}`}>
            <p className="pm-count">{String(c.ch).padStart(2, "0")} / {String(CHAPTERS).padStart(2, "0")}{c.tag ? ` · ${c.tag}` : ""}</p>
            <h2 className={c.list ? "list" : ""}>{c.lines.map(([t, d], i) => {
              const El = c.list || i === c.lines.length - 1 ? "b" : "span";
              return <El key={i} className="slam" style={{ animationDelay: `${d * BEAT}ms` }}>{t}</El>;
            })}</h2>
          </div>
        )}

        <div className={`pm-end${phase === "end" ? " on" : ""}`}>
          {phase === "end" && <>
            <div className="pm-brand slam">GON<span>DOLA</span></div>
            <h2><span className="slam d1">The ski trip</span><b className="slam d2 big">that actually happens.</b></h2>
            <p className="pm-sub slam d3">8 friends. 1 plan. 0 drama.</p>
            <p className="pm-what slam d4">Group ski-trip planner · Free</p>
            <p className="pm-url slam d5">gondolacrew.com</p>
          </>}
        </div>
      </div>
    </div>
  );
}

function Mountains() {
  return (
    <svg className="pm-mtn" viewBox="0 0 540 960" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="pmsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1220" /><stop offset=".6" stopColor="#101a2c" /><stop offset="1" stopColor="#060a12" /></linearGradient>
        <linearGradient id="pmfar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#24344f" /><stop offset="1" stopColor="#0f1828" /></linearGradient>
        <linearGradient id="pmnear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#18243a" /><stop offset="1" stopColor="#070b13" /></linearGradient>
      </defs>
      <rect width="540" height="960" fill="url(#pmsky)" />
      <g className="pm-far">
        <path d="M-40 700 L60 560 L120 610 L210 470 L280 560 L340 500 L430 600 L500 520 L600 640 L600 960 L-40 960Z" fill="url(#pmfar)" />
        <path d="M210 470 L238 506 L222 502 L206 516 L190 500Z M500 520 L520 545 L505 542 L492 552 L482 540Z M60 560 L78 586 L64 582 L52 590 L44 582Z" fill="#c9d6ea" opacity=".55" />
      </g>
      <g className="pm-near">
        <path d="M-40 820 L90 660 L170 740 L270 610 L360 720 L440 650 L600 800 L600 960 L-40 960Z" fill="url(#pmnear)" />
        <path d="M270 610 L300 648 L282 644 L266 660 L250 646 L240 650Z M90 660 L112 690 L96 686 L82 696 L72 688Z M440 650 L462 676 L446 672 L432 682 L424 672Z" fill="#e9eef7" opacity=".7" />
      </g>
    </svg>
  );
}
