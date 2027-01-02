"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { CUR_SYMBOL, setDisplayCurrency } from "./engine";
import { browserClient } from "./supabase/client";

// Each rider sees prices in their own currency. Everything is stored in euros; this only changes how
// amounts are shown (and converts a typed-in budget back to euros). The choice is saved on the rider's
// account (so it follows them to another phone or computer) and kept in this browser for a fast first paint.
export const CURRENCIES = ["ILS", "EUR", "USD", "GBP", "CHF"] as const;
export type Cur = (typeof CURRENCIES)[number];
const KEY = "gondola-cur", RATES = "gondola-fx";
const FALLBACK: Record<string, number> = { EUR: 1, USD: 1.16, CHF: 0.93, GBP: 0.86, ILS: 4.3 };

/** A first guess from the browser: Israel shows shekels, the US dollars, the UK pounds, Switzerland francs, the rest euros. */
export function guessCurrency(): Cur {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const lang = (navigator.language || "").toLowerCase();
    if (tz === "Asia/Jerusalem" || tz === "Asia/Tel_Aviv" || lang.startsWith("he")) return "ILS";
    if (tz === "Europe/London" || lang === "en-gb") return "GBP";
    if (tz === "Europe/Zurich" || lang.endsWith("-ch")) return "CHF";
    if (tz.startsWith("America/") && (lang === "en-us" || lang === "en")) return "USD";
  } catch {}
  return "EUR";
}

type Ctx = { cur: Cur; set: (c: Cur) => void; ver: number };
const C = createContext<Ctx>({ cur: "EUR", set: () => {}, ver: 0 });
export const useCurrency = () => useContext(C);
export const symbolOf = (c: string) => (CUR_SYMBOL as Record<string, string>)[c] || c;

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [cur, setCur] = useState<Cur>("EUR");
  const [ver, setVer] = useState(0);
  const apply = (c: Cur, rates: Record<string, number>) => { setDisplayCurrency(c, rates[c] || FALLBACK[c] || 1); setVer((v) => v + 1); };
  useEffect(() => {
    let c: Cur = "EUR", rates = FALLBACK;
    try { const s = localStorage.getItem(KEY) as Cur | null; c = s && (CURRENCIES as readonly string[]).includes(s) ? s : guessCurrency(); } catch { c = guessCurrency(); }
    try { const r = JSON.parse(localStorage.getItem(RATES) || "null"); if (r && r.EUR) rates = r; } catch {}
    setCur(c); apply(c, rates);
    // The account's saved choice wins over this browser's guess.
    browserClient()?.auth.getSession().then(({ data }) => {
      const saved = data.session?.user?.user_metadata?.currency as Cur | undefined;
      if (saved && (CURRENCIES as readonly string[]).includes(saved) && saved !== c) {
        c = saved; try { localStorage.setItem(KEY, saved); } catch {}
        let r2 = rates; try { const r = JSON.parse(localStorage.getItem(RATES) || "null"); if (r && r.EUR) r2 = r; } catch {}
        setCur(saved); apply(saved, r2);
      }
    }).catch(() => {});
    fetch("/api/fx").then((r) => r.json()).then((j) => {
      if (!j || !j.EUR) return;
      try { localStorage.setItem(RATES, JSON.stringify(j)); } catch {}
      apply(c, j);
    }).catch(() => {});
  }, []);
  const set = (c: Cur) => {
    try { localStorage.setItem(KEY, c); } catch {}
    let rates = FALLBACK; try { const r = JSON.parse(localStorage.getItem(RATES) || "null"); if (r && r.EUR) rates = r; } catch {}
    setCur(c); apply(c, rates);
    const sb = browserClient();
    sb?.auth.getSession().then(({ data }) => { if (data.session) sb.auth.updateUser({ data: { currency: c } }).catch(() => {}); }).catch(() => {});
  };
  return <C.Provider value={{ cur, set, ver }}>{children}</C.Provider>;
}

/** "Prices in ₪ ILS", a small picker for the account menu. */
export function CurrencyPicker() {
  const { cur, set } = useCurrency();
  return (
    <label className="mrow curpick"><span>Prices in</span>
      <select className="field" value={cur} onChange={(e) => set(e.target.value as Cur)} aria-label="Show prices in">
        {CURRENCIES.map((c) => <option key={c} value={c}>{symbolOf(c).trim()} {c}</option>)}
      </select>
    </label>
  );
}
