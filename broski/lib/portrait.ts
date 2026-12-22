// Crew image templates. One house style, a few fixed scenes; members only pick from closed lists,
// so every card in a crew looks like it comes from the same game and nobody types a free prompt.

export const TEMPLATES = [
  { v: "card", l: "Player card", e: "🃏" },
  { v: "apres", l: "Après", e: "🍻" },
] as const;
export const JACKETS = ["red", "salmon pink", "sky blue", "navy", "forest green", "orange", "purple", "black", "white", "yellow"];
export const PROPS = [
  { v: "none", l: "Nothing" },
  { v: "champagne", l: "Champagne bottle", p: "holding a champagne bottle with a gold foil top" },
  { v: "laptop", l: "Laptop", p: "holding an open laptop" },
  { v: "energy", l: "Energy drink", p: "holding a plain energy drink can with no logo" },
  { v: "coffee", l: "Coffee", p: "holding a steaming coffee cup" },
  { v: "map", l: "Piste map", p: "holding an unfolded piste map" },
  { v: "camera", l: "Action camera", p: "holding a small action camera on a stick" },
];

const STYLE = "Gondola house style: a polished 3D video-game character render, soft cinematic rim light, crisp detail, deep navy background with gently falling snow. Keep each person's face, skin tone, hair and facial hair true to the reference photos. No text, no letters, no logos, no brand names, no watermarks.";

export type PortraitOpts = { template: string; jacket: string; prop: string; gear: "ski" | "board" };

export function portraitPrompt(o: PortraitOpts) {
  const jacket = JACKETS.includes(o.jacket) ? o.jacket : JACKETS[0];
  const prop = PROPS.find((p) => p.v === o.prop && p.p)?.p;
  const gear = o.gear === "board" ? "a snowboard standing upright behind them" : "a pair of skis standing upright behind them";
  if (o.template === "apres") {
    return `Turn the person in the reference photos into a waist-up character on a sunny après-ski terrace, wearing an open ${jacket} ski jacket with goggles pushed up on the forehead, ${gear}${prop ? `, ${prop}` : ""}, laughing. Vertical 3:4 portrait. ${STYLE}`;
  }
  return `Turn the person in the reference photos into a head-and-shoulders video-game player card portrait, wearing a ${jacket} ski jacket with goggles pushed up on the forehead, ${gear}${prop ? `, ${prop}` : ""}, confident smile. Vertical 3:4 portrait. ${STYLE}`;
}

export function posterPrompt(portraits: number, photos = 0) {
  const src = [portraits ? `${portraits} character portrait${portraits === 1 ? "" : "s"}` : "", photos ? `${photos} photo${photos === 1 ? "" : "s"} of the crew` : ""].filter(Boolean).join(" and ");
  return `Make one crew poster from these ${src}: every person shown, together inside a red gondola cabin high above snowy Alpine peaks, smiling at the camera. Keep each person's face and hair exactly as in their image, and give everyone ski or snowboard gear and bright ski jackets. Don't add people who aren't in the images. Wide 16:9 image. ${STYLE}`;
}

export const MAX_PHOTOS = 3;
export const MAX_BYTES = 5 * 1024 * 1024;
export const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
