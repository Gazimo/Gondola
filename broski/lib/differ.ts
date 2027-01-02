import { PRIO, SKILL, LODGING, eur, stretchLabel } from "./engine";
import type { Response } from "./types";

// Where the crew pulls in different directions, worked out from everyone's answers, so the choice in
// Pick is made in the open: whose budget is tight, who can't make the best dates, whose level or
// style is far from the rest. Each line names the people, because "the budgets differ" helps nobody.
export type Split = { k: "budget" | "dates" | "level" | "sleep" | "prio" | "novelty"; icon: string; short: string; text: string };
// Icon names (components/Icon) for each priority.
export const PRIO_ICON: Record<string, string> = { price: "coins", size: "map", snow: "snow", apres: "beer", offpiste: "trees", travel: "plane", groomed: "route" };

const first = (n: string) => (n || "?").split(" ")[0];
const list = (a: string[]) => (a.length <= 2 ? a.join(" and ") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

export function splits(resps: Response[], nameOf: (id: string) => string, g: any): Split[] {
  if (resps.length < 2) return [];
  const out: Split[] = [];
  const nm = (r: Response) => first(nameOf(r.userId));

  const bud = resps.filter((r) => +r.budget > 0).sort((a, b) => +a.budget - +b.budget);
  if (bud.length > 1 && +bud[bud.length - 1].budget > 1.25 * +bud[0].budget) {
    const lo = bud[0], hi = bud[bud.length - 1];
    out.push({ k: "budget", icon: "wallet", short: `${nm(lo)} ${eur(+lo.budget)} ↔ ${nm(hi)} ${eur(+hi.budget)}`, text: `Budget: ${nm(lo)} up to ${eur(+lo.budget)}, ${nm(hi)} up to ${eur(+hi.budget)}` });
  }

  const best = g?.when?.[0];
  if (best) {
    const out2 = resps.filter((r) => !best.who.includes(r.userId)).map(nm);
    if (out2.length) out.push({ k: "dates", icon: "dates", short: `${list(out2)} can't make the best dates`, text: `Dates: ${list(out2)} can't make ${stretchLabel(best)}, the dates most of you can` });
  } else if (resps.some((r) => r.avail || (r.weeks || []).length)) {
    out.push({ k: "dates", icon: "dates", short: "No dates fit everyone yet", text: "Dates: there's no stretch that works for everyone yet" });
  }

  const sk = resps.map((r) => ({ r, s: +r.skill || 2 })).sort((a, b) => a.s - b.s);
  if (sk[sk.length - 1].s - sk[0].s >= 2) {
    const lbl = (s: number) => (SKILL.find((x: any) => x.v === s)?.l || "").toLowerCase();
    out.push({ k: "level", icon: "peak", short: `${nm(sk[0].r)} ${lbl(sk[0].s)} ↔ ${nm(sk[sk.length - 1].r)} ${lbl(sk[sk.length - 1].s)}`, text: `Level: ${nm(sk[0].r)} is ${lbl(sk[0].s)}, ${nm(sk[sk.length - 1].r)} is ${lbl(sk[sk.length - 1].s)}` });
  }

  const lodg = (r: Response) => (Array.isArray(r.lodging) ? r.lodging : [r.lodging || "both"]) as string[];
  const apt = resps.filter((r) => { const l = lodg(r); return l.length === 1 && l[0] === "apt"; });
  const spa = resps.filter((r) => { const l = lodg(r); return l.length === 1 && l[0] === "hotel"; });
  if (apt.length && spa.length) {
    const l = (v: string) => (LODGING.find((x: any) => x.v === v)?.l || v).split(":")[0].toLowerCase();
    out.push({ k: "sleep", icon: "house", short: `${list(apt.map(nm))} apartment ↔ ${list(spa.map(nm))} hotel`, text: `Sleep: ${list(apt.map(nm))} want${apt.length === 1 ? "s" : ""} an ${l("apt")}, ${list(spa.map(nm))} a ${l("hotel")}` });
  }

  PRIO.forEach((p: any) => {
    const hi = resps.filter((r) => (+r.prio?.[p.k] || 3) >= 5), lo = resps.filter((r) => (+r.prio?.[p.k] || 3) <= 1);
    if (hi.length && lo.length) out.push({ k: "prio", icon: PRIO_ICON[p.k] || "star", short: `${p.l.split(" & ")[0]}: ${list(hi.map(nm))} ↔ ${list(lo.map(nm))}`, text: `${p.l}: matters most to ${list(hi.map(nm))}, not at all to ${list(lo.map(nm))}` });
  });

  const nw = resps.filter((r) => r.novelty === "new"), fav = resps.filter((r) => r.novelty === "fav");
  if (nw.length && fav.length) out.push({ k: "novelty", icon: "sparkles", short: `New: ${list(nw.map(nm))} ↔ favourite: ${list(fav.map(nm))}`, text: `Somewhere new: ${list(nw.map(nm))} want${nw.length === 1 ? "s" : ""} a new resort, ${list(fav.map(nm))} a favourite` });
  return out;
}

const WEAK = 3; // a criterion scored 3 of 10 or lower is a real weak spot for this resort
const PK: Record<string, [string, string]> = {
  price: ["a low price", "this is one of the pricier options"], size: ["a big area", "the ski area is small"],
  snow: ["reliable snow", "the snow is less reliable"], apres: ["après", "evenings are quiet"],
  offpiste: ["off-piste", "there's little off-piste"], travel: ["a short transfer", "the transfer is long"],
  groomed: ["blue and red runs", "there are few blue and red runs"],
};

export type Give = { icon: string; who: string; text: string };
/** Who gives something up with this option, and what: a budget, a level, the dates, or something they rated top. */
export function gives(x: any, resps: Response[], nameOf: (id: string) => string, stretch?: { who: string[] } | null): Give[] {
  const out: Give[] = [];
  const t = x.r.km.total || 1;
  resps.forEach((r) => {
    const n = nameOf(r.userId), whose = n === "you" ? "your" : `${first(n)}'s`, who = n === "you" ? "you" : first(n), Who = who === "you" ? "You" : who;
    if (r.budget && r.budget < x.c.total) out.push({ icon: "wallet", who, text: `Over ${whose} budget by ${eur(x.c.total - r.budget)}` });
    if (+r.skill === 1 && x.r.km.easy / t < 0.2) out.push({ icon: "peak", who, text: `Few easy runs for ${who}` });
    if (+r.skill >= 4 && (x.r.km.adv + x.r.km.free) / t < 0.15) out.push({ icon: "peak", who, text: `Few black runs or off-piste for ${who === "you" ? "your" : `${who}'s`} expert level` });
    if (stretch && !stretch.who.includes(r.userId)) out.push({ icon: "dates", who, text: `${Who} can't make these dates` });
    const top = PRIO.filter((p: any) => (+r.prio?.[p.k] || 3) >= 5 && x.crit?.[p.k] != null && x.crit[p.k] <= WEAK && !(x.est || []).includes(p.k))[0];
    if (top && PK[top.k]) out.push({ icon: PRIO_ICON[top.k] || "star", who, text: `${Who} rated ${PK[top.k][0]} top, but ${PK[top.k][1]}` });
  });
  return out;
}
export const tradeoffs = (x: any, resps: Response[], nameOf: (id: string) => string, stretch?: { who: string[] } | null) => gives(x, resps, nameOf, stretch).map((g) => g.text);

/** Who has voted: a like or a dislike counts. */
export function voters(resps: Response[]) {
  return new Set(resps.filter((r) => (r.likes || []).length > 0 || (r.dislikes || []).length > 0 || !!r.veto).map((r) => r.userId));
}
