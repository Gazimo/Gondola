// The promo video is cut to a 128 BPM grid (Run-DMC, "It's Tricky"). Beat 0 is the first chapter's
// downbeat; the intro takes the 8 beats before it, each chapter takes 8 beats (2 bars), and the end
// card takes 12. Both the promo frame and the tour inside it schedule against the same start time.
export const BPM = 128;
export const BEAT = 60000 / BPM;
// Beat 0 is the song's first "It's tricky", 10 s into the video. The time before it is the quiet
// drum build, shown as the group chat filling up. INTRO is in beats and need not be whole.
export const INTRO = 10 / (60 / BPM), END = 12;
// The group chat that builds up before the hook, faster toward the drop.
export const CHAT: [number, string][] = [
  [-19, "Who's in for March?"], [-16, "Which week works?"], [-13, "Too pricey for me"], [-11, "I only ski black runs"],
  [-9, "Can't do Feb"], [-7.5, "Austria or France??"], [-6, "Has anyone booked?"], [-5, "Wait, which dates"],
  [-4, "4 nights or 5?"], [-3, "Need a cheap flight"], [-2, "Guys?"], [-1, "Guys??"],
];
export const CHAT_COUNT = [12, 27, 41, 60, 78, 95, 113, 131, 150, 168, 185, 200];
// The app stays on screen at one steady size. Each card's headline fades in over it on its beat
// (the screen dims a little behind it) and fades out at `out`, when the app moves again.
export type Card = { b: number; out: number; ch: number; list?: boolean; lines: [string, number][]; tag?: string };
export const CARDS: Card[] = [
  { b: 4, out: 12, ch: 1, list: true, lines: [["One's on a budget.", 0], ["One only skis black.", 2], ["One can't do Feb.", 4]] },
  { b: 14, out: 18, ch: 1, lines: [["Everyone adds", 0], ["their own must-haves.", 1]], tag: "2-minute survey" },
  { b: 26, out: 32, ch: 2, lines: [["Gondola finds the resort", 0], ["that works for all of them.", 2]], tag: "215 resorts ranked" },
  { b: 38, out: 44, ch: 3, lines: [["The crew weighs in.", 0], ["The captain makes the call.", 2]], tag: "Likes · Dislikes · Lock" },
  { b: 50, out: 56, ch: 4, lines: [["Flights, beds, passes.", 0], ["Everyone sees what's booked.", 2]], tag: "Bookings" },
  { b: 62, out: 68, ch: 5, lines: [["Your crew,", 0], ["as player cards.", 2]], tag: "The crew" },
];
export const CHAPTERS = 5;
export const APP_START = 4; // the first headline comes a bar after the hook
export const APP_END = 76; // beat the end card starts on
export const LAST = APP_END + END; // beat when the video ends
export const at = (start: number, beat: number) => start + (beat + INTRO) * BEAT;

// What the tour does inside the phone, on the beat. While a headline is on screen the phone is
// hidden, so moves between screens happen then; the taps you see show their ring on their beat and
// press one beat later.
export type BeatAct = { b: number; tap?: string; silent?: boolean; scroll?: number | string; top?: boolean; go?: number };
export const BEATS: BeatAct[] = [
  { b: -20, tap: "Next: invite the crew", silent: true },
  { b: 12, tap: ".panel > summary", silent: true },
  { b: 13, scroll: 260 },
  { b: 19, scroll: 300 },
  { b: 22, scroll: 300 },
  { b: 25, tap: "Pick the resort now" },
  { b: 32, scroll: "ol.rank li" },
  { b: 37, scroll: ".votes" },
  { b: 45, tap: "Lock this resort" },
  { b: 49, tap: "Start booking" },
  { b: 57, scroll: 300 },
  { b: 61, tap: "tab:Crew" },
  { b: 69, tap: ".cnav button[aria-label='Next player']" },
  { b: 72, tap: ".cnav button[aria-label='Next player']" },
];
