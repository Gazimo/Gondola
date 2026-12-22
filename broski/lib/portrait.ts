// Crew portraits. One shoot for the whole crew: the framing is fixed, the crew kit is shared, and every
// other choice comes from a closed list, so nobody types a free prompt and the cards look like one set.

export const BACKGROUNDS = [
  { v: "studio", l: "Dark studio", p: "a plain dark charcoal studio backdrop, almost black" },
  { v: "night", l: "Night summit", p: "a night-time mountain summit with a starry sky, softly out of focus" },
  { v: "storm", l: "Blizzard", p: "a wind-blown blizzard with snow streaking through the frame" },
  { v: "ridge", l: "Alpine ridge", p: "a sharp Alpine ridge far below, softly out of focus" },
] as const;

export const LIGHTS = [
  { v: "ember", l: "Orange rim light", p: "hard warm orange rim light from behind and to the side, a soft key light on the face, high contrast" },
  { v: "ice", l: "Cold blue light", p: "hard cold blue rim light from behind, a soft white key light on the face, high contrast" },
  { v: "golden", l: "Golden hour", p: "low golden-hour sun from the side, long warm highlights, rich contrast" },
  { v: "neon", l: "Après neon", p: "pink and teal neon light from both sides, like an après-ski bar at night" },
] as const;

// The crew kit: one outfit for everyone, picked by the organizer.
export const KITS = [
  { v: "olive", l: "Olive & orange", p: "an olive-green technical shell jacket with orange zips and orange lining, black backpack straps across the chest, mirrored orange-red goggles pushed up on the forehead" },
  { v: "black", l: "Black & red", p: "a matte black technical shell jacket with red zips and red details, black backpack straps across the chest, mirrored red goggles pushed up on the forehead" },
  { v: "retro", l: "90s neon", p: "a loud 1990s one-piece ski suit in neon pink, teal and purple blocks, retro mirrored goggles pushed up on the forehead" },
  { v: "alpine", l: "White & navy", p: "a white and navy alpine race jacket with clean panels, mirrored blue goggles pushed up on the forehead" },
] as const;

// The detail in each portrait comes from the rider's top-rated traits on their card.
export const TRAIT_PROPS: Record<string, string> = {
  level: "a pair of skis or a snowboard with fresh snow on the edges",
  apres: "a cold beer in a plain glass bottle tucked in a chest pocket",
  sleep: "a plain energy drink can with no label in a chest pocket",
  cook: "a wooden spoon tucked into a chest pocket",
  drive: "a set of car keys on a carabiner clipped to a backpack strap",
  fun: "a party popper streamer caught on the shoulder",
  funny: "a rubber chicken poking out of a chest pocket",
  nav: "a folded piste map tucked into a chest pocket",
  rely: "an avalanche transceiver clipped to a backpack strap",
};
export const DEFAULTS = { background: "studio", light: "ember", kit: "olive" };

export function topTraits(r: Record<string, number> = {}, n = 2) {
  return Object.entries(r).filter(([k, v]) => TRAIT_PROPS[k] && typeof v === "number" && v > 75).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

const STYLE = "Photorealistic, like a sports-brand campaign photo: shot on a full-frame camera with an 85mm lens, real skin texture, sharp detail, rich saturated colour. Snow everywhere: flakes falling through the air in front of and behind the person, some caught sharp and glowing in the rim light, others soft out-of-focus bokeh; a dusting of snow on the hair, shoulders and backpack straps; small sparkles where the light catches ice crystals and the goggle lenses. Real fabric with snow and grime on the jacket. Not a 3D render, not CGI, not a video-game character, not an illustration, not airbrushed. The face must be instantly recognisable as the same person: keep the face shape, features, age, skin tone, hair colour, hair length and facial hair exactly as in the reference photos, and keep the true hair colour even under coloured light. No text, no letters, no logos, no brand names, no watermarks.";

export type PortraitOpts = { background: string; light: string; kit: string; gear: "ski" | "board"; traits: string[] };

const pick = <T extends { v: string; p: string }>(list: readonly T[], v: string) => (list.find((x) => x.v === v) || list[0]).p;

export function portraitPrompt(o: PortraitOpts) {
  const gear = o.gear === "board" ? "a snowboard with a mountain graphic slung on the back, rising behind one shoulder" : "a pair of skis on the back, rising behind one shoulder";
  const details = o.traits.map((t) => TRAIT_PROPS[t]).filter(Boolean);
  return `Edit the reference photo into a new portrait of the same person. The face is the most important thing: it must stay the same real person, recognisable at a glance by their partner or friends, with their exact eyes, nose, mouth, jawline, skin and hair colour. Frame it chest-up and tight: the head and shoulders fill the upper two thirds, shot from slightly below, with a serious confident look or a half smile, not grinning. They wear ${pick(KITS, o.kit)}, with ${gear}${details.length ? `, and ${details.join(" and ")}` : ""}. Background: ${pick(BACKGROUNDS, o.background)}. Light: ${pick(LIGHTS, o.light)}. Vertical 2:3 photo. ${STYLE}`;
}

// Change only the outfit on an existing portrait, so a new crew kit needs no new photos.
export function restylePrompt(kit: string) {
  return `Edit this portrait. Change only the clothing: they now wear ${pick(KITS, kit)}. Keep everything else exactly as it is: the same person and face, the same expression, pose, framing, background, light, snow and gear. Vertical 2:3 photo. ${STYLE}`;
}

export function posterPrompt(portraits: number, photos = 0) {
  const src = [portraits ? `${portraits} portrait${portraits === 1 ? "" : "s"}` : "", photos ? `${photos} photo${photos === 1 ? "" : "s"} of the crew` : ""].filter(Boolean).join(" and ");
  return `One group photo made from these ${src}: every person shown, together inside a red gondola cabin high above snowy Alpine peaks, smiling at the camera. Keep each person's face and hair exactly as in their image. Don't add people who aren't in the images. Wide 16:9 photo. ${STYLE}`;
}

export const MAX_PHOTOS = 3;
export const MAX_BYTES = 5 * 1024 * 1024;
export const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
