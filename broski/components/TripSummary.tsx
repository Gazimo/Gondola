"use client";
import Icon from "./Icon";
import { CrewCarousel } from "./Crew";
import { useEffect, useMemo, useState } from "react";
import { byId, eur, groupParams, tripCost } from "@/lib/engine";
import { bookingExpenses, coverage, CHECKLIST, ICON, LABEL } from "@/lib/booked";
import { settleUp } from "@/lib/settle";
import { tripNights } from "@/lib/stage";
import type { TripStore } from "@/lib/useTrip";

type Day = { t: string; snow: number };
type Spot = { id: string; depth: number | null; today?: string | null; days: Day[] };

// The last step: the whole trip on one screen. Each row opens its own page.
export default function TripSummary({ store, go, shareText, shareUrl }: { store: TripStore; go: (where: string) => void; shareText: string; shareUrl: string }) {
  const d = store.trip.details;
  const r: any = d.locked ? byId(d.locked) : null;
  const ids = store.members.map((m) => m.id);
  const first = (id: string) => (id === store.meId ? "you" : (store.members.find((m) => m.id === id)?.name || "Someone").split(" ")[0]);
  const nights = tripNights(store.responses, d);
  const [copied, setCopied] = useState(false);
  const cov = useMemo(() => coverage(d.bookings || [], ids), [d.bookings, ids.join(",")]); // eslint-disable-line
  const row = (k: (typeof CHECKLIST)[number]) => {
    const done = ids.filter((id) => cov[k][id]?.done), missing = ids.filter((id) => !cov[k][id]?.done);
    const one = (d.bookings || []).find((b) => !b.removed && b.kind === k && b.status === "booked");
    const perRider = k === "flight" || k === "pass";
    const named = one?.title && one.title.trim().toLowerCase() !== LABEL[k].toLowerCase() ? one.title : "";
    const text = !missing.length ? (perRider ? "Everyone's booked" : named || "Booked")
      : !done.length ? "Not booked yet"
      : perRider ? `${done.length} of ${ids.length} booked · ${missing.map(first).join(", ")} still open` : "Not booked yet";
    return { k, ok: !missing.length, text };
  };
  const per = useMemo(() => (r ? tripCost(r, groupParams(store.responses, d)).total : 0), [r, store.responses, d]);
  const money = useMemo(() => settleUp([...bookingExpenses(d.bookings || [], ids), ...store.expenses], ids), [d.bookings, store.expenses, ids.join(",")]); // eslint-disable-line
  const mine = money.settle.filter((s) => s.from === store.meId || s.to === store.meId);
  const moneyText = [
    per ? `About ${eur(per)} each` : "",
    money.total ? `${eur(money.total)} logged` : "Nothing logged yet",
    ...mine.map((s) => (s.from === store.meId ? `you owe ${first(s.to)} ${eur(s.v)}` : `${first(s.from)} owes you ${eur(s.v)}`)),
  ].filter(Boolean).join(" · ");

  const [snow, setSnow] = useState<Spot | null>(null);
  useEffect(() => {
    if (!d.locked) return;
    fetch(`/api/snow?ids=${encodeURIComponent(d.locked)}`).then((x) => (x.ok ? x.json() : null)).then((j) => setSnow(j?.spots?.[0] || null)).catch(() => {});
  }, [d.locked]);
  const snowText = useMemo(() => {
    if (!snow) return "Loading the forecast…";
    const today = snow.today || "";
    const next = snow.days.filter((x) => x.t >= today);
    const best = next.reduce((a, x) => (x.snow > (a?.snow || 0) ? x : a), null as Day | null);
    const ground = snow.depth == null ? "" : `${Math.round(snow.depth * 100)} cm on the ground`;
    const pow = best && best.snow >= 10 ? `powder ${new Date(best.t + "T12:00").toLocaleDateString("en-GB", { weekday: "long" })}, ${Math.round(best.snow)} cm` : `${Math.round(next.reduce((a, x) => a + (x.snow || 0), 0))} cm in the next 7 days`;
    return [ground, pow].filter(Boolean).join(" · ");
  }, [snow]);

  // Shares the invite link, so a friend who opens it can see the trip and join (the trip page itself needs a seat).
  const share = async () => {
    const url = shareUrl || (typeof location !== "undefined" ? `${location.origin}/demo` : "");
    try { if (navigator.share) { await navigator.share({ title: store.trip.name, text: shareText, url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(`${shareText} ${url}`); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch {}
  };

  const Line = ({ icon, title, text, ok, act, onClick }: { icon: string; title: string; text: string; ok?: boolean; act?: string; onClick?: () => void }) => (
    <li className={`sumrow${ok ? " ok" : ""}`}>
      <span className="sumi" aria-hidden="true"><Icon name={icon} size={18} /></span>
      <div><b>{title}</b><span>{text}</span></div>
      {ok ? <span className="sumok" aria-label="Done"><Icon name="check" size={14} /></span> : act && onClick ? <button type="button" className="btn ghost small" onClick={onClick}>{act}</button> : null}
    </li>
  );

  return (
    <section className="sec tripsum">
      <div className="sumcards"><CrewCarousel members={store.members} meId={store.meId} onEdit={(id) => go(id === store.meId ? "mycard" : "crew")} canEdit={(id) => id === store.meId}
        onMakeCard={store.live && !store.responses.some((r) => r.userId === store.meId) ? () => go("survey") : undefined} /></div>
      <ul className="sumlist">
        {CHECKLIST.map((k) => { const x = row(k); return <Line key={k} icon={ICON[k]} title={k === "pass" ? "Ski passes" : k === "flight" ? "Flights" : LABEL[k]} text={x.text} ok={x.ok} act="Mark" onClick={() => go("book")} />; })}
        <Line icon="money" title="Money" text={moneyText} act="Costs" onClick={() => go("costs")} />
        <Line icon="snow" title="Snow" text={snowText} act="Snow" onClick={() => go("snow")} />
      </ul>
      <button type="button" className="btn" onClick={share}>{copied ? "Invite link copied. Paste it in the group chat" : "Share the trip"}</button>
    </section>
  );
}
