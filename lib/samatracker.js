// Samatracker lookup for sam.ai: cached Buffalo bundle (no token needed).
// Used when a tag or person is mentioned, before falling back to web search.
const BUNDLE_URL = "https://samatracker.vercel.app/data/buffalo.json";
const HUB_URL = "https://samatracker.vercel.app";

let cache = null; // { at, bundle }
const TTL_MS = 6 * 60 * 60 * 1000;

async function loadBundle() {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.bundle;
  const res = await fetch(BUNDLE_URL, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("samatracker " + res.status);
  const bundle = await res.json();
  cache = { at: Date.now(), bundle };
  return bundle;
}

function search(players, q, limit = 3) {
  const needle = String(q ?? "").trim().toLowerCase();
  if (!needle || needle.length < 2) return [];
  const starts = [], contains = [];
  for (const p of players) {
    const tag = (p.tag ?? "").toLowerCase();
    if (!tag) continue;
    if (tag === needle) return [p];
    if (tag.startsWith(needle)) starts.push(p);
    else if (tag.includes(needle)) contains.push(p);
  }
  return [...starts, ...contains].slice(0, limit);
}

// candidates: @tags, "quoted", X vs Y, and the name after think of / know about / who is
function candidates(question) {
  const out = [];
  const q = String(question ?? "");
  for (const m of q.matchAll(/@([\w\-]{2,24})/g)) out.push(m[1]);
  for (const m of q.matchAll(/"([^"]{2,32})"/g)) out.push(m[1]);
  for (const m of q.matchAll(/(\b[\w\-]{2,24})\s+(?:vs\.?|versus|against)\s+(\b[\w\-]{2,24})/gi)) out.push(m[1], m[2]);
  for (const m of q.matchAll(/(?:think of|know about|who is|how is|how good is)\s+([\w\-]{2,24}(?:\s+[\w\-]{2,16}){0,2})/gi)) out.push(m[1].trim());
  return [...new Set(out.map((s) => s.trim()).filter((s) => s.length >= 2 && s.length <= 32))].slice(0, 4);
}

function card(p, bundle) {
  const per = Object.entries(p.per ?? {})
    .map(([slug, r]) => `${slug === "monday-night-smashball" ? "MNSB" : "UBSR"} ${r.events}e/${r.wins}w`)
    .join(", ");
  const chars = (p.topChars ?? []).slice(0, 3).map((c) => `${c.n} (${c.g})`).join(", ") || "chars unreported";
  const prof = p.profile ? ` https://www.start.gg/${p.profile}` : "";
  const recent = (bundle.events ?? []).filter((e) => e.w === p.id).slice(-3).reverse()
    .map((e) => bundle.tmap?.[e.t]?.d ?? "").filter(Boolean).join(", ");
  return `${p.tag}: ${p.totalEvents} events, ${p.totalWins} wins, ${p.totalTop8} top8s (${per}). mains ${chars}. first ${p.first ?? "?"}, last ${p.last ?? "?"}.${recent ? ` recent wins: ${recent}.` : ""}${prof}`;
}

function h2hText(a, b, bundle) {
  const key = [String(a.id), String(b.id)].sort().join("|");
  const row = bundle.h2h?.[key];
  if (!row) return `${a.tag} vs ${b.tag}: no Ultimate Singles sets together at these series.`;
  const flip = String(b.id) < String(a.id);
  const [loS, hiS, loG, hiG, scored, last] = row;
  const aSets = flip ? hiS : loS, bSets = flip ? loS : hiS;
  const aGames = flip ? hiG : loG, bGames = flip ? loG : hiG;
  return `${a.tag} vs ${b.tag} at locals: sets ${aSets}-${bSets}, games ${aGames}-${bGames} (${scored} scored)${last ? `, last ${last}` : ""}.`;
}

// Best-effort: returns "" when nothing matches or the hub is unreachable.
export async function samatrackerContext(question) {
  if (!/(vs\.?|versus|against|head.to.head|\bh2h\b|record|placed|placement|top\s?8|\bpr\b|rank|who is|think of|know about|how good|@|")/i.test(String(question ?? ""))) return "";
  const cands = candidates(question);
  if (!cands.length) return "";
  let bundle;
  try {
    bundle = await loadBundle();
  } catch {
    return "";
  }
  const hits = [];
  for (const c of cands) {
    const [p] = search(bundle.players ?? [], c, 1);
    if (p && !hits.some((h) => h.id === p.id)) hits.push(p);
    if (hits.length >= 2) break;
  }
  if (!hits.length) return "";
  const lines = hits.map((p) => card(p, bundle));
  if (hits.length === 2) lines.push(h2hText(hits[0], hits[1], bundle));
  return `Samatracker Buffalo cache (built ${bundle.built}, ${HUB_URL}):\n${lines.join("\n")}\nUse this first for these tags; say it in ur own words.`;
}
