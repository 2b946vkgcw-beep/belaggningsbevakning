// Hämtar Trafikverkets beläggningsupphandlingar och efterannonser (tilldelningar) från
// Kommers Annons (kommersannons.se). Där finns även sådant som inte publiceras i TED,
// t.ex. Region Sydöstras och Södras tilldelningar. Efterannonser syns bara ca 30 dagar,
// så de sparas i awards.json när de dyker upp.
import { regionsFor } from "./regions.mjs";

const BASE = "https://www.kommersannons.se";
const UA = { "User-Agent": "Mozilla/5.0 (compatible; belaggningsbevakning)" };
const TERMS = ["beläggning", "asfalt", "slitlager", "ytbehandling"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ENT = { auml: "ä", ouml: "ö", aring: "å", Auml: "Ä", Ouml: "Ö", Aring: "Å", eacute: "é", nbsp: " ", amp: "&", quot: '"', lt: "<", gt: ">", ndash: "–", copy: "©" };
const decode = (t) => t
  .replace(/&#x([0-9a-f]+);/gi, (_, c) => String.fromCodePoint(parseInt(c, 16)))
  .replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(+c))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);
const text = (html) => decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " "))
  .replace(/[\u00a0\u200b]/g, " ").replace(/\s+/g, " ").trim();
const num = (s) => { if (!s) return null; const v = +s.replace(/\s/g, "").replace(",", "."); return Number.isFinite(v) && v > 0 ? v : null; };
const dmy = (s) => s?.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1") ?? null;
const iso = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);
// Värdet efter en etikett i den gamla formen "Etikett Värde Nästa etikett"
const after = (t, label, re = /([^]*?)/) => t.match(new RegExp(`${label}\\s+${re.source}`))?.[1]?.trim() || null;

async function session(kind) {
  const r = await fetch(`${BASE}/Notices/${kind}s`, { headers: UA });
  if (!r.ok) throw new Error(`Kommers ${kind}s: HTTP ${r.status}`);
  const html = await r.text();
  const token = html.match(/name="__RequestVerificationToken" type="hidden" value="([^"]+)"/)?.[1];
  const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  if (!token) throw new Error("Kommers: hittade ingen token");
  return { token, cookie };
}

// Sök i listan (bara aktuella annonser). Returnerar [{ nid, ref, title, published, rowText }]
async function list(kind, s, term) {
  const body = new URLSearchParams({ __RequestVerificationToken: s.token, SelectedProcuringEntity: "Trafikverket", SearchString: term });
  const r = await fetch(`${BASE}/Notices/${kind}s`, { method: "POST", headers: { ...UA, cookie: s.cookie, "Content-Type": "application/x-www-form-urlencoded" }, body });
  if (!r.ok) throw new Error(`Kommers sök "${term}": HTTP ${r.status}`);
  const html = await r.text();
  return html.split(`href="/Notices/${kind}/`).slice(1).map((p) => {
    const nid = p.match(/^(\d+)/)[1];
    const row = text(p.slice(p.indexOf(">") + 1, p.indexOf('<div class="row') > 0 ? p.indexOf('<div class="row') : 2500));
    const [, ref, title] = row.match(/^(KOM-\d+)\s+-\s+(.*?)\s+Datum då annonsen/) ?? [];
    return { nid, ref, title, published: iso(row.match(/publicering (\d{4}-\d{2}-\d{2})/)?.[1]), row };
  }).filter((x) => x.ref);
}

async function page(kind, nid) {
  await sleep(400);
  const r = await fetch(`${BASE}/Notices/${kind}/${nid}`, { headers: UA });
  if (!r.ok) throw new Error(`Kommers ${kind}/${nid}: HTTP ${r.status}`);
  return text(await r.text());
}

// Det äldre, svenska formatet (efterannonser och vissa annonser): "Etikett Värde"
function oldFormat(t, row) {
  const title = after(t, "2\\. Föremål Titel", /(.*?)\s+Referensnummer/) ?? row.title;
  const place = t.match(/Plats för utförande \(NUTS-kod\)(.*?)(?:Avtalsperiodens|Optioner|$)/)?.[1] ?? "";
  const nuts = [...place.matchAll(/\b(SE\d{1,3})\b/g)].map((m) => m[1]);
  const cpvMain = t.match(/Huvudsaklig CPV-kod\s+(\d{8})/)?.[1];
  return {
    id: row.ref, title, buyer: "Trafikverket", city: null,
    published: iso(after(t, "Datum då annonsen skickades för publicering", /(\d{4}-\d{2}-\d{2})/)) ?? row.published,
    cpv: [...new Set([cpvMain, ...[...t.matchAll(/(\d{8})-\d\s+-/g)].map((m) => m[1])].filter(Boolean))],
    procedure: null,
    estimated: num(after(t, "Uppskattat värde", /([\d\s.,]+?)\s+Information/)),
    regions: regionsFor(nuts, title, "Trafikverket"),
    start: iso(after(t, "Avtalsperiodens start", /(\d{4}-\d{2}-\d{2})/)),
    end: iso(after(t, "Avtalsperiodens slut", /(\d{4}-\d{2}-\d{2})/)),
    source: "kommers", kommersRef: row.ref,
  };
}

function parseAward(t, row) {
  const winners = [...t.matchAll(/Officiellt namn anbudsgivare\s+(.*?)\s+Nationellt organisationsnummer\s+([\d-]+)/g)];
  const low = [...t.matchAll(/Lägsta anbud\s+([\d\s.,]+?)\s+Högsta/g)].map((m) => num(m[1]));
  const high = [...t.matchAll(/Högsta anbud\s+([\d\s.,]+?)\s+Kommer/g)].map((m) => num(m[1]));
  const offers = [...t.matchAll(/Antal mottagna anbud\s+(\d+)/g)].map((m) => +m[1]);
  const priceOnly = /Tilldelningsgrund\s+Pris\b/.test(t) && !/Tilldelningsgrund\s+Pris\s*(och|-|–)?\s*kvalitet/i.test(t);
  const bids = [...new Set([...low, ...high].filter(Boolean))].sort((a, b) => a - b);
  const oneWinner = winners.length === 1 && low.length === 1;
  return {
    ...oldFormat(t, row), type: "kommers-award",
    url: `${BASE}/Notices/AwardNotice/${row.nid}`,
    winners: winners.map((m) => m[1].trim()), winnerIds: winners.map((m) => m[2]), winnerSize: [],
    tenderers: [], bids, bidRange: true, currency: "SEK",
    // Vid ren priskonkurrens med en vinnare är vinnande anbud = lägsta anbud
    value: oneWinner && priceOnly ? low[0] : null, valueFromLowest: oneWinner && priceOnly,
    offers: offers.length ? offers.reduce((a, b) => a + b, 0) : null,
    decided: [...t.matchAll(/Beslutsdatum\s+(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]).sort()[0] ?? null,
    signed: [...t.matchAll(/Kontraktsdatum\s+(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]).sort().at(-1) ?? null,
    procedureType: null,
  };
}

function parseTender(t, row) {
  if (/2\. Föremål Titel/.test(t)) return {
    ...oldFormat(t, row), type: "kommers-tender", url: `${BASE}/Notices/TenderNotice/${row.nid}`,
    deadline: iso(after(t, "Sista dag då anbud eller anbudsansökan ska ha inkommit", /(\d{4}-\d{2}-\d{2})/)),
  };
  const pick = (label, re = /([^:]+?)(?=\s+[A-ZÅÄÖ][a-zåäö ]+\s*(?:\(|:))/) => t.match(new RegExp(`${label}\\s*:\\s*${re.source}`))?.[1]?.trim() ?? null;
  const title = pick("Titel", /(.*?)\s+Beskrivning/) ?? row.title;
  // Bara utförandeplatsen (Leveransplats), inte Trafikverkets adress i Borlänge
  const nuts = [...t.matchAll(/Leveransplats Del av land \(NUTS\)\s*:[^()]*\(\s*(SE\d{1,3})\s*\)/g)].map((m) => m[1]);
  const cpv = [...new Set([...t.matchAll(/klassificering\s*\(\s*cpv\s*\)\s*:\s*(\d{8})/gi)].map((m) => m[1]))];
  const deadlines = [...t.matchAll(/Tidsfrist för mottagande av (?:anbud|anbudsansökningar)\s*:\s*(\d{2}\/\d{2}\/\d{4})/g)].map((m) => dmy(m[1])).sort();
  const starts = [...t.matchAll(/Startdatum\s*:\s*(\d{2}\/\d{2}\/\d{4})/g)].map((m) => dmy(m[1])).sort();
  const ends = [...t.matchAll(/Slutdatum för varaktighet\s*:\s*(\d{2}\/\d{2}\/\d{4})/g)].map((m) => dmy(m[1])).sort();
  return {
    id: row.ref, title, buyer: "Trafikverket", city: null, published: row.published,
    cpv, type: "kommers-tender",
    procedure: t.match(/Förfarandets identifierare\s*:\s*([0-9a-f-]{36})/i)?.[1] ?? null,
    estimated: num(t.match(/Beräknat värde exklusive moms\s*:\s*([\d\s]+)/)?.[1]),
    url: `${BASE}/Notices/TenderNotice/${row.nid}`,
    regions: regionsFor(nuts, title, "Trafikverket"),
    start: starts[0] ?? null, end: ends.at(-1) ?? null,
    deadline: deadlines[0] ?? null, source: "kommers", kommersRef: row.ref,
  };
}

// Beläggningsarbete, inte konsulttjänster (byggledning m.m.)
const relevant = (x) => x.cpv.some((c) => c.startsWith("4523")) || (!x.cpv.length && /belägg|asfalt|slitlager/i.test(x.title));

export async function fetchKommers({ knownAwardIds = new Set() } = {}) {
  const out = { tenders: [], awards: [] };
  for (const [kind, key, parse] of [["TenderNotice", "tenders", parseTender], ["AwardNotice", "awards", parseAward]]) {
    const s = await session(kind);
    const rows = new Map();
    for (const term of TERMS) {
      const r = await list(kind, s, term);
      if (r.length >= 40) console.warn(`Kommers: "${term}" gav ${r.length} träffar, fler kan finnas på nästa sida`);
      for (const x of r) { const prev = rows.get(x.ref); if (!prev || +x.nid > +prev.nid) rows.set(x.ref, x); }
      await sleep(400);
    }
    for (const row of rows.values()) {
      if (key === "awards" && knownAwardIds.has(row.ref)) continue; // redan hämtad
      try {
        const item = parse(await page(kind, row.nid), row);
        if (relevant(item)) out[key].push(item);
      } catch (e) { console.warn(e.message); }
    }
  }
  return out;
}
