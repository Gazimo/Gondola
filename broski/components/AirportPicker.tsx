"use client";
import { useId, useMemo, useState } from "react";
import { HOME_AIRPORTS, homeAirport } from "@/lib/engine";

const label = (a: any) => `${a.city || a.name} (${a.code})`;

// Type a city or code and pick from a real list. The native datalist barely shows on iPhone, so this draws its own.
export function AirportPicker({ value, onChange, id, placeholder = "City or airport code, e.g. Tel Aviv or LHR" }: { value: string; onChange: (code: string) => void; id?: string; placeholder?: string }) {
  const cur = homeAirport(value);
  const [q, setQ] = useState(cur ? label(cur) : "");
  const [open, setOpen] = useState(false);
  const lid = useId();
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (cur && q === label(cur)) return [];
    if (t.length < 1) return [];
    return HOME_AIRPORTS.filter((a: any) => a.code.toLowerCase().startsWith(t) || (a.city || "").toLowerCase().includes(t) || a.name.toLowerCase().includes(t)).slice(0, 6);
  }, [q, cur]);
  const pick = (a: any) => { onChange(a.code); setQ(label(a)); setOpen(false); };
  return (
    <div className="apick">
      <input id={id} className="field" value={q} role="combobox" aria-expanded={open && hits.length > 0} aria-controls={lid} aria-autocomplete="list"
        onChange={(e) => { setQ(e.target.value); setOpen(true); if (cur) onChange(""); }}
        onFocus={(e) => { setOpen(true); e.currentTarget.select(); }}
        onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) { e.preventDefault(); pick(hits[0]); } }}
        placeholder={placeholder} autoComplete="off" />
      {open && hits.length > 0 && (
        <ul className="apick-list" id={lid} role="listbox">
          {hits.map((a: any) => (
            <li key={a.code} role="option" aria-selected={false}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(a)}>{a.city || a.name} <b>{a.code}</b>{a.city && a.name !== a.city ? <small>{a.name}</small> : null}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
