// Scoring engine ported from the Ski Trip Scorecard.
// @ts-nocheck
export const PRIO = [
  {k:"price",    l:"Low total price"},
  {k:"size",     l:"Big ski area"},
  {k:"snow",     l:"Reliable March snow"},
  {k:"apres",    l:"Après & evenings out"},
  {k:"offpiste", l:"Off-piste & freeride"},
  {k:"travel",   l:"Short, easy travel"},
  {k:"liftdist", l:"Short walk to the lift"},
  {k:"spa",      l:"Spa & sauna"},
  {k:"scenery",  l:"Views & scenery"},
  {k:"groomed",  l:"Lots of blue & red runs", h:"Scored by kilometres of blue + red pistes"}
];
export const SKILL = [{v:1,l:"Beginner",e:"🐣",fx:["🐣","🍼"]},{v:2,l:"Intermediate",e:"🙂",fx:["⛷️","👍"]},{v:3,l:"Advanced",e:"😎",fx:["😎","🔥"]},{v:4,l:"Expert",e:"💀",fx:["💀","⚡","🔥"]}];
export const RIDE = [{v:"ski",l:"Ski",e:"🎿",fx:["🎿","⛷️"]},{v:"board",l:"Snowboard",e:"🏂",fx:["🏂","🤙"]}];
export const OFFDAY = [{v:"no",l:"Every day",e:"💪",fx:["💪","⛷️","🔥"]},{v:"yes",l:"I might take a day off",e:"🛌",fx:["🛌","☕","😴"]}];
export const WEEKS = [{v:"w1",l:"Mar 7–11",e:"📅"},{v:"w2",l:"Mar 14–18",e:"📅"},{v:"w3",l:"Mar 21–25",e:"📅"},{v:"w4",l:"Mar 28–Apr 1 (Easter week)",e:"🐣"}];
export const LODGING = [{v:"apt",l:"Apartment: own room, kitchen",e:"🏠",fx:["🏠","🍳","🛏️","🍝"]},{v:"hotel",l:"Hotel with spa",e:"🧖",fx:["🧖","♨️","🍆","🛎️"]},{v:"both",l:"Both: apartment with spa access",e:"🏠♨️",fx:["🏠","♨️","🍳","🍆"]}];
export const NOVELTY = [{v:"new",l:"Somewhere new",e:"✨",fx:["✨","🧭","🗺️","⭐"]},{v:"any",l:"Don't mind",e:"🤷",fx:["🤷"]},{v:"fav",l:"Back to a favourite",e:"❤️",fx:["❤️","🔁","🍻"]}];
// Slider riders and burst particles per priority. "img:" draws the drink photo.
export const PRIO_FX = {
  price:{r:["🪙","💶","💸","💸","🤑"],p:["💸","🪙"]}, size:{r:["🗺️"],p:["🗺️","🚡","⛷️"]}, snow:{r:["🌤️","🌨️","❄️","❄️","☃️"],p:["❄️","❄️","❄️","🌨️"]},
  apres:{r:["img"],p:["img","🦌","🍻","🎶"]}, offpiste:{r:["🌲"],p:["🌲","💨","🏔️"]}, travel:{r:["✈️"],p:["✈️","🧳","🚐"]},
  liftdist:{r:["🚡"],p:["🚡","👟"]}, spa:{r:["🍆"],p:["🍆","♨️","💦","🧖"]}, scenery:{r:["🏔️"],p:["🏔️","🌅","📸"]}, groomed:{r:["🎿"],p:["🟦","🟥","🎿"]}
};

// israeli: 1 = off the Israeli radar, 10 = mainstream for Israelis. been: resorts the crew has visited.
// lodge: per person per night, 4 sharing, March. est: fields that are estimates.
export const RESORTS = [
 {id:"stanton",name:"St Anton",country:"Austria",air:"Zurich / Innsbruck",flight:505,transfer:80,trans:"~2.25 h from Zurich, 1.25 h from Innsbruck",pass4:331,rent4:170,lodge:{apt:170,hotel:240},food:75,km:300,top:2811,israeli:8,zrhHalf:true,been:[],
  s:{size:8,snow:9,apres:10,offpiste:10,travel:7,liftdist:7,spa:8,scenery:7},beg:4,exp:10,board:8,offday:6,note:"Ski Arlberg pass, legendary après and steeps.",est:["transfer","rent4","lodge","food"]},
 {id:"lech",name:"Lech–Zürs–Warth",country:"Austria",air:"Zurich / Innsbruck",flight:505,transfer:90,trans:"~2.25 h from Zurich",pass4:331,rent4:180,lodge:{apt:190,hotel:280},food:85,km:300,top:2811,israeli:3,been:[],zrhHalf:true,
  s:{size:8,snow:10,apres:6,offpiste:10,travel:7,liftdist:8,spa:10,scenery:9},beg:6,exp:9,board:8,offday:6,note:"Same Arlberg pass as St Anton, but village-quiet. Warth gets the most snow in the Alps. Spa hotels are top class and priced to match.",est:["transfer","rent4","lodge","food"]},
 {id:"ischgl",name:"Ischgl / Kappl",country:"Austria",air:"Zurich / Innsbruck",flight:505,transfer:80,trans:"~2.5 h from Zurich, 1.5 h from Innsbruck",pass4:325,rent4:165,lodge:{apt:155,hotel:220},food:70,km:239,top:2872,israeli:9,zrhHalf:true,been:[],
  s:{size:7,snow:8,apres:10,offpiste:7,travel:6,liftdist:8,spa:9,scenery:7},beg:6,exp:7,board:8,offday:5,note:"Party capital, links to Samnaun. Your most-visited area.",est:["transfer","pass4","rent4","lodge","food"]},
 {id:"solden",name:"Sölden",country:"Austria",air:"Munich / Innsbruck",flight:450,transfer:75,trans:"~1.25 h from Innsbruck",pass4:322,rent4:160,lodge:{apt:130,hotel:180},food:65,km:144,top:3340,israeli:8,been:[],
  s:{size:7,snow:10,apres:7,offpiste:7,travel:7,liftdist:7,spa:9,scenery:9},beg:6,exp:8,board:8,offday:7,note:"Two glaciers, wide fast runs, the Aqua Dome thermal spa 30 min down the valley.",est:["flight","transfer","rent4","lodge","food"]},
 {id:"gurgl",name:"Obergurgl–Hochgurgl",country:"Austria",air:"Munich / Innsbruck",flight:450,transfer:90,trans:"~1.75 h from Innsbruck",pass4:322,rent4:160,lodge:{apt:150,hotel:215},food:70,km:110,top:3080,israeli:4,been:[],
  s:{size:5,snow:10,apres:4,offpiste:7,travel:6,liftdist:9,spa:9,scenery:9},beg:7,exp:7,board:7,offday:5,note:"Sölden's quieter neighbour at the end of the same valley, same Ötztal pass. Highest village in Austria, mostly ski-in hotels.",est:["flight","transfer","rent4","lodge","food"]},
 {id:"serfaus",name:"Serfaus-Fiss-Ladis",country:"Austria",air:"Munich / Innsbruck",flight:450,transfer:70,trans:"~1.25 h from Innsbruck",pass4:288,rent4:155,lodge:{apt:130,hotel:190},food:65,km:214,top:2828,israeli:3,been:[],
  s:{size:8,snow:8,apres:6,offpiste:6,travel:8,liftdist:8,spa:9,scenery:9},beg:9,exp:6,board:8,offday:7,note:"Sunny plateau, wide motorway runs, huge views, very modern lifts. Popular with Germans and Dutch, rarely with Israelis.",est:["flight","transfer","rent4","lodge","food"]},
 {id:"obertauern",name:"Obertauern",country:"Austria",air:"Salzburg",flight:590,transfer:60,trans:"~1 h from Salzburg",pass4:274,rent4:150,lodge:{apt:120,hotel:180},food:60,km:100,top:2313,israeli:2,been:[],
  s:{size:5,snow:9,apres:7,offpiste:6,travel:9,liftdist:10,spa:8,scenery:7},beg:8,exp:5,board:7,offday:3,note:"A snow bowl at 1,700 m where the whole village is ski-in/ski-out around a lift circuit. Cheapest pass on the list.",est:["transfer","rent4","lodge","food"]},
 {id:"saalbach",name:"Saalbach Hinterglemm",country:"Austria",air:"Salzburg",flight:590,transfer:60,trans:"~1.25 h from Salzburg",pass4:316,rent4:150,lodge:{apt:130,hotel:190},food:65,km:270,top:2096,israeli:6,been:[],
  s:{size:9,snow:6,apres:9,offpiste:6,travel:9,liftdist:8,spa:8,scenery:7},beg:8,exp:6,board:9,offday:6,note:"Big modern circuit and lively après. Lower altitude, so late-March snow is a gamble.",est:["transfer","rent4","lodge","food"]},
 {id:"zell",name:"Zell am See–Kaprun",country:"Austria",air:"Salzburg",flight:590,transfer:60,trans:"~1 h from Salzburg",pass4:316,rent4:150,lodge:{apt:120,hotel:180},food:60,km:138,top:3029,israeli:6,been:[],
  s:{size:7,snow:7,apres:7,offpiste:6,travel:9,liftdist:5,spa:8,scenery:10},beg:7,exp:6,board:7,offday:9,note:"Lake town plus the Kitzsteinhorn glacier. Best for a rest day: lake, town, Tauern Spa. Most lodging needs a bus to the lift.",est:["transfer","rent4","lodge","food"]},
 {id:"montafon",name:"Silvretta Montafon",country:"Austria",air:"Zurich",flight:505,transfer:85,trans:"~1.75 h from Zurich",pass4:270,rent4:150,lodge:{apt:110,hotel:160},food:60,km:140,top:2430,israeli:2,been:[],zrhHalf:true,
  s:{size:6,snow:7,apres:5,offpiste:8,travel:6,liftdist:6,spa:7,scenery:9},beg:7,exp:7,board:8,offday:5,note:"Vorarlberg's big local area with strong freeride. Almost no Israelis, good value.",est:["transfer","pass4","rent4","lodge","food"]},
 {id:"zillertal",name:"Zillertal (Mayrhofen)",country:"Austria",air:"Munich",flight:420,transfer:70,trans:"~2 h from Munich",pass4:285,rent4:150,lodge:{apt:110,hotel:170},food:60,km:546,top:3250,israeli:10,been:[],
  s:{size:9,snow:7,apres:8,offpiste:6,travel:8,liftdist:6,spa:7,scenery:7},beg:8,exp:7,board:8,offday:6,note:"Four areas plus the Hintertux glacier. ",est:["flight","transfer","pass4","rent4","lodge","food"]},
 {id:"valthorens",name:"Val Thorens (3 Vallées)",country:"France",air:"Geneva",flight:520,transfer:90,trans:"~3 h from Geneva",pass4:335,rent4:170,lodge:{apt:140,hotel:230},food:70,km:600,top:3230,israeli:9,been:[],
  s:{size:10,snow:10,apres:8,offpiste:8,travel:4,liftdist:10,spa:7,scenery:6},beg:7,exp:9,board:8,offday:4,note:"World's largest linked area, village at 2,300 m, nearly all ski-in. Very Israeli.",est:["flight","transfer","pass4","rent4","lodge","food"]},
 {id:"tignes",name:"Tignes–Val d'Isère",country:"France",air:"Geneva",flight:520,transfer:100,trans:"~3–3.5 h from Geneva",pass4:330,rent4:170,lodge:{apt:150,hotel:240},food:70,km:300,top:3450,israeli:5,been:[],
  s:{size:8,snow:10,apres:7,offpiste:10,travel:4,liftdist:9,spa:7,scenery:8},beg:6,exp:10,board:8,offday:5,note:"High, snow-sure, serious off-piste.",est:["flight","transfer","pass4","rent4","lodge","food"]},
 {id:"saintefoy",name:"Sainte-Foy Tarentaise",country:"France",air:"Geneva",flight:520,transfer:100,trans:"~3 h from Geneva",pass4:180,rent4:150,lodge:{apt:110,hotel:170},food:60,km:40,top:2620,israeli:1,been:[],
  s:{size:3,snow:8,apres:2,offpiste:10,travel:4,liftdist:9,spa:5,scenery:9},beg:5,exp:9,board:7,offday:3,note:"Tiny chalet village next to Tignes, famous among freeriders for untracked powder. Day trips to Tignes or La Rosière. Very quiet at night.",est:["flight","transfer","pass4","rent4","lodge","food"]},
 {id:"altabadia",name:"Alta Badia (Dolomites)",country:"Italy",air:"Venice / Innsbruck",flight:450,transfer:100,trans:"~2.5 h from Venice",pass4:335,rent4:150,lodge:{apt:120,hotel:190},food:60,km:1200,top:3269,israeli:4,been:[],
  s:{size:10,snow:7,apres:5,offpiste:4,travel:5,liftdist:7,spa:9,scenery:10},beg:9,exp:5,board:5,offday:7,note:"Sella Ronda on the Dolomiti Superski pass, stunning scenery, great food and spa hotels. Some flat links are annoying on a board.",est:["flight","transfer","pass4","rent4","lodge","food"]},
 {id:"livigno",name:"Livigno",country:"Italy",air:"Milan Bergamo",flight:400,transfer:110,trans:"~3.5 h from Bergamo",pass4:270,rent4:140,lodge:{apt:100,hotel:150},food:45,km:115,top:2797,israeli:9,been:[],
  s:{size:5,snow:8,apres:7,offpiste:6,travel:3,liftdist:7,spa:8,scenery:7},beg:8,exp:5,board:9,offday:6,note:"Duty-free town with great snowparks. Long drive in.",est:["flight","transfer","pass4","rent4","lodge","food"]},
 {id:"grandmassif",name:"Grand Massif (Flaine, Samoëns)",country:"France",air:"Geneva",flight:520,transfer:60,trans:"~1–1.25 h from Geneva",pass4:230,rent4:150,lodge:{apt:110,hotel:170},food:60,km:265,top:2480,israeli:3,been:[],
  s:{size:8,snow:7,apres:4,offpiste:8,travel:9,liftdist:9,spa:6,scenery:8},beg:8,exp:7,board:7,offday:5,note:"France's closest big area to Geneva. Flaine is a ski-in bowl at 1,600 m with good off-piste and Mont Blanc views; Samoëns is a pretty old village lower down (slushy in late March). Quiet evenings.",est:["flight","transfer","pass4","rent4","lodge","food"]},
 {id:"cervinia",name:"Cervinia (Matterhorn, with Zermatt)",country:"Italy",air:"Turin / Milan",flight:400,transfer:100,trans:"~2 h from Turin, ~2.5 h from Milan",pass4:324,rent4:140,lodge:{apt:110,hotel:170},food:50,km:322,top:3899,israeli:5,been:[],
  s:{size:9,snow:10,apres:6,offpiste:5,travel:5,liftdist:7,spa:7,scenery:10},beg:8,exp:6,board:7,offday:6,note:"High and snow-sure, under the Matterhorn, with very long wide reds (the Ventina runs ~11 km). Ski over the border to Zermatt for lunch. Top lifts close in strong wind. Pass shown is the international one with Zermatt; Italy-only is €235.50 for 4 days.",est:["flight","transfer","rent4","lodge","food"]},
 {id:"laax",name:"Laax (Flims–Laax–Falera)",country:"Switzerland",air:"Zurich",flight:505,transfer:90,trans:"~1.75 h from Zurich",pass4:300,rent4:200,lodge:{apt:140,hotel:210},food:85,km:224,top:3018,israeli:2,been:[],zrhHalf:true,
  s:{size:7,snow:8,apres:8,offpiste:8,travel:8,liftdist:7,spa:8,scenery:8},beg:8,exp:7,board:10,offday:7,note:"Europe's snowboard capital: huge parks, a young crowd and the Riders Palace party scene. Wide reds, lake town Flims for a rest day. Swiss prices; the lift pass is dynamic, cheaper booked early and on weekdays.",est:["transfer","pass4","rent4","lodge","food"]},
 {id:"andermatt",name:"Andermatt + Sedrun",country:"Switzerland",air:"Zurich",flight:505,transfer:80,trans:"~1.5 h from Zurich",pass4:305,rent4:200,lodge:{apt:150,hotel:230},food:85,km:101,top:2961,israeli:2,been:[],zrhHalf:true,
  s:{size:5,snow:9,apres:4,offpiste:10,travel:8,liftdist:7,spa:8,scenery:8},beg:5,exp:9,board:7,offday:5,note:"Freeride legend on the Gemsstock (mostly reds and blacks), linked over the Oberalp pass to Sedrun's long cruisers. Gets huge dumps. Quiet evenings, upmarket spa hotels.",est:["transfer","rent4","lodge","food"]},
 {id:"engelberg",name:"Engelberg–Titlis",country:"Switzerland",air:"Zurich",flight:505,transfer:60,trans:"~1.25 h from Zurich",pass4:310,rent4:200,lodge:{apt:120,hotel:190},food:85,km:82,top:3020,israeli:5,been:[],zrhHalf:true,
  s:{size:4,snow:8,apres:5,offpiste:10,travel:10,liftdist:5,spa:7,scenery:9},beg:5,exp:9,board:7,offday:7,note:"Titlis glacier to 3,000 m with some of the best lift-accessed off-piste in the Alps (Laub, Steinberg). Small groomed area, quiet village, Lucerne 35 min away for a rest day. Israelis know Titlis from summer sightseeing more than for skiing.",est:["transfer","pass4","rent4","lodge","food"]}
];
// Piste km by difficulty (skiresort.com): b = easy/blue (French greens included), r = intermediate/red, k = difficult/black.
export const RUNS = {stanton:[130,120,50],lech:[130,120,50],ischgl:[47,140,52],solden:[76,40,29],gurgl:[60,33,19],serfaus:[47,112,27],
  obertauern:[61,35,4],saalbach:[140,112,18],zell:[61,50,29],montafon:[60,50,32],zillertal:[44,66,32],valthorens:[336,204,60],
  tignes:[165,75,60],saintefoy:[10,27,6],altabadia:[74,47,9],livigno:[32,63,20],
  laax:[85,76,15],grandmassif:[135,95,35],cervinia:[75,220,27],andermatt:[18,54,29],engelberg:[18,43,10]};
export const RUNS_NOTE = {stanton:"whole Ski Arlberg",lech:"whole Ski Arlberg",ischgl:"incl. Samnaun",zell:"Schmitten + Kitzsteinhorn",zillertal:"Mayrhofen only",valthorens:"whole 3 Vallées",altabadia:"Alta Badia only; Sella Ronda adds more",andermatt:"Andermatt–Sedrun + Gemsstock",cervinia:"incl. Zermatt",grandmassif:"whole Grand Massif"};
RESORTS.forEach(r => { const [b,rd,k] = RUNS[r.id]; r.runs = {b, r:rd, k, br:b+rd}; });
export const groomedScore = br => Math.max(0, Math.min(10, 1 + 9*Math.log(br/30)/Math.log(18)));
export const SOURCES = [
 ["Cervinia–Valtournenche 2026/27","https://www.schneehoehen.de/skigebiete/preise/breuil-cervinia-valtournenche"],
 ["Grand Massif day passes 2026/27","https://www.skiinfo.fr/le-grand-massif/forfaits-de-ski.html"],
 ["Andermatt–Sedrun–Disentis 2026/27","https://www.schneehoehen.de/skigebiete/preise/skiarena-andermatt-sedrun"],
 ["LAAX lift tickets","https://snowstash.com/europe/switzerland/laax/lift-tickets"],
 ["Ski Arlberg 2026/27","https://www.schneehoehen.de/skigebiete/preise/st-anton-am-arlberg"],
 ["Ötztal (Sölden, Gurgl) 2026/27","https://www.schneehoehen.de/skigebiete/preise/gurgl"],
 ["Ski Alpin Card (Saalbach, Zell, Kaprun) 2026/27","https://www.schneehoehen.de/skigebiete/preise/europa-sportregion-kaprun-zell-am-see"],
 ["Obertauern 2026/27","https://www.schneehoehen.de/skigebiete/preise/obertauern"],
 ["Serfaus-Fiss-Ladis 2026/27","https://www.schneehoehen.de/skigebiete/preise/serfaus-fiss-ladis"],
 ["Les 3 Vallées 2026/27","https://www.les3vallees.com/en/ski-pass/solo-pass/"],
 ["Tignes–Val d'Isère 2026/27","https://guide-ski.fr/?p=554"],
 ["Dolomiti Superski 2026/27","https://en.ilsole24ore.com/art/dolomiti-superski-ski-pass-prices-AJm3iLUB"],
 ["Zillertal & Ischgl 6-day 2026/27","https://www.snowthere.com/de/reisefuehrer/europe-vs-usa-family-ski-cost"],
 ["Winter flight fares from TLV","https://jpost.com/consumerism/article-881003"]
];

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const eur = n => "€" + Math.round(n).toLocaleString("en-US");
export const median = a => { if(!a.length) return null; const s=[...a].sort((x,y)=>x-y); const m=Math.floor(s.length/2); return s.length%2?s[m]:(s[m-1]+s[m])/2; };
export const share = (arr, f) => arr.length ? arr.filter(f).length / arr.length : 0;
export const isGem = r => r.israeli <= 4 && r.s.travel >= 6;


/* ---------- Scoring ---------- */
export function lodgePrice(r, style){ return style === "both" ? Math.round((r.lodge.apt + r.lodge.hotel) / 2 * 1.05) : r.lodge[style]; }
export function tripCost(r, nights, style){
  const days = nights; // Sun–Thu: arrive early Sunday or ski Mon–Thu with an evening flight home
  const k = days / 4;
  const pass = r.pass4 * k, rent = r.rent4 * k;
  const lodge = lodgePrice(r, style) * nights, food = r.food * nights;
  return { flight:r.flight, transfer:r.transfer, pass, rent, lodge, food, days,
           total: r.flight + r.transfer + pass + rent + lodge + food };
}
export function groupParams(resps){
  if(!resps.length){
    const w = {}; PRIO.forEach(p => w[p.k] = 3);
    return { n:0, weights:w, nights:4, style:"both", budgets:[], skills:[2,3], weeks:{}, vetoes:{}, late:0, board:0, off:0, novelty:0 };
  }
  const w = {}; PRIO.forEach(p => { w[p.k] = resps.reduce((s,r)=>s+(+r.prio?.[p.k]||3),0)/resps.length; });
  const weeks = {}; resps.forEach(r => (r.weeks||[]).forEach(m => weeks[m]=(weeks[m]||0)+1));
  const vetoes = {}; resps.forEach(r => (r.vetoes||[]).forEach(v => (vetoes[v]=vetoes[v]||[]).push(r)));
  const lc = {apt:0,hotel:0,both:0}; resps.forEach(r => lc[r.lodging||"both"]++);
  const topStyle = Object.entries(lc).sort((a,b)=>b[1]-a[1])[0];
  const style = topStyle[1] / resps.length > 0.5 ? topStyle[0] : "both";
  const nov = resps.reduce((s,r)=>s+(r.novelty==="new"?1:r.novelty==="fav"?-1:0),0)/resps.length;
  return { n:resps.length, weights:w, nights: Math.round(median(resps.map(r=>+r.nights||4))), style,
    budgets: resps.map(r=>+r.budget||2200), skills: resps.map(r=>+r.skill||2), weeks, vetoes,
    late: share(resps, r => (r.weeks||[]).some(x => x==="w3"||x==="w4")),
    board: share(resps, r => r.ride==="board"), off: share(resps, r => r.offday==="yes"), novelty: nov };
}
export function rankResorts(g, history = {}){
  const costs = RESORTS.map(r => tripCost(r, g.nights, g.style));
  const tot = costs.map(c=>c.total), lo = Math.min(...tot), hi = Math.max(...tot);
  const weights = {...g.weights, snow: g.weights.snow + 0.5*g.late, terrain: 3, board: 3*g.board, offday: 2*g.off, novelty: 2.5*Math.abs(g.novelty)};
  const rows = RESORTS.map((r,i) => {
    const c = costs[i];
    const crit = {...r.s, price: hi===lo ? 10 : 10*(hi - c.total)/(hi - lo), board: r.board, offday: r.offday};
    crit.groomed = groomedScore(r.runs.br);
    crit.terrain = g.skills.reduce((s,k)=>{ const t=(k-1)/3; return s + r.beg*(1-t) + r.exp*t; },0) / g.skills.length;
    const fresh = (history[r.id]||[]).length ? 1 : Math.min(10, 11 - r.israeli*0.6);
    crit.novelty = g.novelty >= 0 ? fresh : 11 - fresh;
    let sum=0, wsum=0; const contrib = {};
    Object.keys(weights).forEach(k => { if(!weights[k]) return; sum += weights[k]*crit[k]; wsum += weights[k]; contrib[k] = weights[k]*(crit[k]-5); });
    const over = g.budgets.filter(b => b < c.total).length;
    const overShare = g.budgets.length ? over / g.budgets.length : 0;
    const vetoedBy = g.vetoes[r.id] || [];
    const score = Math.max(0, Math.round(sum/wsum*10 - 20*overShare));
    return { r, c, crit, contrib, score, over, vetoedBy };
  });
  rows.sort((a,b) => (a.vetoedBy.length>0) - (b.vetoedBy.length>0) || b.score - a.score);
  return rows;
}
export const CRIT_LABEL = {price:"Price",size:"Ski area",snow:"Snow",apres:"Après",offpiste:"Off-piste",travel:"Travel",liftdist:"Lift distance",spa:"Spa",scenery:"Views",groomed:"Blue & red runs",terrain:"Fits our levels",board:"Board-friendly",offday:"Rest-day options",novelty:"Newness"};
const pick = (v, list, def) => list.some(o => o.v === v) ? v : def;
export function clean(d){
  const prio = {}; PRIO.forEach(p => prio[p.k] = Math.min(5, Math.max(1, Math.round(+d?.prio?.[p.k] || 3))));
  return {
    name: String(d?.name || "").slice(0,40),
    budget: Math.min(10000, Math.max(0, +d?.budget || 2200)),
    skill: Math.min(4, Math.max(1, Math.round(+d?.skill || 2))),
    ride: pick(d?.ride, RIDE, "ski"), offday: pick(d?.offday, OFFDAY, "no"), prio,
    weeks: (Array.isArray(d?.weeks)?d.weeks:[]).filter(m => WEEKS.some(w=>w.v===m)),
    nights: Math.min(5, Math.max(3, Math.round(+d?.nights || 4))),
    lodging: pick(d?.lodging, LODGING, "both"), novelty: pick(d?.novelty, NOVELTY, "any"),
    vetoes: (Array.isArray(d?.vetoes)?d.vetoes:[]).filter(v => RESORTS.some(r=>r.id===v))
  };
}
