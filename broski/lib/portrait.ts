// Crew image templates. One house style, a few fixed scenes; members only pick from closed lists,
// so every portrait in a crew looks like the same photo shoot and nobody types a free prompt.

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

const STYLE = "Photorealistic, indistinguishable from a real photograph: shot on a full-frame camera with an 85mm lens, natural daylight on snow, real skin texture with pores and fine lines, real fabric and gear, shallow depth of field, true-to-life colour. Not a 3D render, not CGI, not a video-game character, not an illustration, not airbrushed. Keep the person's face, age, skin tone, hair and facial hair exactly as in the reference photos. No text, no letters, no logos, no brand names, no watermarks.";

export type PortraitOpts = { template: string; jacket: string; prop: string; gear: "ski" | "board" };

export function portraitPrompt(o: PortraitOpts) {
  const jacket = JACKETS.includes(o.jacket) ? o.jacket : JACKETS[0];
  const prop = PROPS.find((p) => p.v === o.prop && p.p)?.p;
  const gear = o.gear === "board" ? "a snowboard" : "a pair of skis";
  if (o.template === "apres") {
    return `A candid waist-up photo of the person in the reference photos on a sunny après-ski terrace in the Alps, wearing an open ${jacket} ski jacket, goggles pushed up on the forehead, ${gear} leaning on the railing behind them${prop ? `, ${prop}` : ""}, laughing. Vertical 3:4 photo. ${STYLE}`;
  }
  return `A head-and-shoulders portrait photo of the person in the reference photos on a ski slope in the Alps, wearing a ${jacket} ski jacket, goggles pushed up on the forehead, ${gear} over the shoulder${prop ? `, ${prop}` : ""}, confident natural smile, snowy peaks softly out of focus behind. Vertical 3:4 photo. ${STYLE}`;
}

export function posterPrompt(portraits: number, photos = 0) {
  const src = [portraits ? `${portraits} portrait${portraits === 1 ? "" : "s"}` : "", photos ? `${photos} photo${photos === 1 ? "" : "s"} of the crew` : ""].filter(Boolean).join(" and ");
  return `One group photo made from these ${src}: every person shown, together inside a red gondola cabin high above snowy Alpine peaks, smiling at the camera. Keep each person's face and hair exactly as in their image. Don't add people who aren't in the images. Wide 16:9 photo. ${STYLE}`;
}

export const MAX_PHOTOS = 3;
export const MAX_BYTES = 5 * 1024 * 1024;
export const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
