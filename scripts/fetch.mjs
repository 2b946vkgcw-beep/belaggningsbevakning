// Hämtar från TED (EU:s öppna annons-API) och Kommers Annons (Trafikverkets upphandlingsportal):
//  1. pågående upphandlingar  → docs/data.json
//  2. tilldelningar (vinnare, anbudsgivare, anbudssummor) → docs/awards.json
// Körs av GitHub Actions. Nya poster skrivs till new.json så att arbetsflödet kan skapa notiser.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { regionsFor } from "./regions.mjs";
import { fetchKommers } from "./kommers.mjs";

const config = JSON.parse(readFileSync("config.json", "utf8"));
const ENDPOINT = "https://api.ted.europa.eu/v3/notices/search";

const TENDER_FIELDS = [
  "publication-number", "notice-title", "buyer-name", "buyer-city", "publication-date",
  "deadline-receipt-tender-date-lot", "classification-cpv", "notice-type", "links",
  "procedure-identifier", "estimated-value-proc", "place-of-performance",
  "contract-duration-start-date-lot", "contract-duration-end-date-lot",
];
const AWARD_FIELDS = [
  "publication-number", "notice-title", "buyer-name", "buyer-city", "publication-date",
  "classification-cpv", "notice-type", "links", "procedure-identifier", "procedure-type",
  "winner-name", "winner-identifier", "winner-size", "organisation-name-tenderer",
  "tender-value", "tender-value-cur", "result-value-notice", "total-value", "framework-value-notice",
  "estimated-value-proc", "received-submissions-type-val", "winner-decision-date", "contract-conclusion-date",
  "place-of-performance", "contract-duration-start-date-lot", "contract-duration-end-date-lot",
];
// Fält som får tas bort om TED inte stöder dem
const OPTIONAL = new Set(["place-of-performance", "buyer-city", "contract-duration-start-date-lot", "contract-duration-end-date-lot"]);
const AWARD_TYPES = /^(can-|veat)/;
const NON_TENDER_TYPES = /^(can-|veat|pin-only|pin-buyer|pin-rtl|pin-tran|compl|corr)/;

const ymd = (d) => d.toISOString().slice(0, 10).replaceAll("-", "");
const since = (days) => ymd(new Date(Date.now() - days * 864e5));
const base = (days) =>
  `classification-cpv IN (${config.cpvCodes.join(" ")}) AND buyer-country = ${config.country} ` +
  `AND publication-date >= ${since(days)}`;

async function search(query, fields) {
  console.log("Fråga:", query);
  fields = [...fields];
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, fields, page, limit: 100, scope: "ALL", paginationMode: "PAGE_NUMBER" }),
    });
    const text = await res.text();
    if (res.status === 400 && /unsupported value/.test(text)) {
      // TED listar de fält som stöds – ta bort valfria fält som inte finns med och försök igen
      const supported = new Set((text.match(/supported values are: ([^)]*)/)?.[1] ?? "").split(",").map((x) => x.trim()));
      const drop = fields.filter((f) => OPTIONAL.has(f) && !supported.has(f));
      if (drop.length) { console.warn("TED stöder inte:", drop.join(", ")); fields = fields.filter((f) => !drop.includes(f)); page--; continue; }
    }
    if (!res.ok) throw new Error(`TED ${res.status}: ${text.slice(0, 500)}`);
    const json = JSON.parse(text);
    const notices = json.notices ?? [];
    all.push(...notices);
    if (notices.length < 100 || all.length >= (json.totalNoticeCount ?? 0)) break;
  }
  return all.filter((n) => n["publication-number"]);
}

// TED-fält kan vara sträng, tal, lista eller {"swe": [...], "eng": [...]}
function strings(v) {
  if (v == null) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (typeof v === "object") return Object.values(v).flatMap(strings);
  return [String(v)];
}
function localizedList(v) {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const l of ["swe", "SWE", "eng", "ENG"]) { const s = strings(v[l]); if (s.length) return s; }
  }
  return strings(v);
}
const localized = (v) => localizedList(v)[0] ?? "";
const day = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);
const num = (v) => { const n = Number(strings(v)[0]); return Number.isFinite(n) && n > 0 ? n : null; };
const cleanTitle = (t) => t.replace(/^Sverige\s+[–-]\s+[^–]+?\s+[–-]\s+/, "") || "Utan titel";

function common(n) {
  const id = n["publication-number"];
  const html = n.links?.html ?? {};
  return {
    id,
    title: cleanTitle(localized(n["notice-title"])),
    buyer: localized(n["buyer-name"]) || "Okänd beställare",
    city: localized(n["buyer-city"]),
    published: day(strings(n["publication-date"])[0]),
    cpv: [...new Set(strings(n["classification-cpv"]))].sort(),
    type: strings(n["notice-type"])[0] ?? "",
    procedure: strings(n["procedure-identifier"])[0] ?? null,
    estimated: num(n["estimated-value-proc"]),
    url: html.SWE ?? html.swe ?? html.ENG ?? `https://ted.europa.eu/sv/notice/-/detail/${id}`,
    regions: regionsFor(strings(n["place-of-performance"]), localized(n["notice-title"]), localized(n["buyer-name"])),
    start: day(strings(n["contract-duration-start-date-lot"]).sort()[0]),
    end: day(strings(n["contract-duration-end-date-lot"]).sort().at(-1)),
  };
}

function normalizeTender(n) {
  const deadlines = strings(n["deadline-receipt-tender-date-lot"]).map(day).filter(Boolean).sort();
  return { ...common(n), deadline: deadlines[0] ?? null };
}

function normalizeAward(n) {
  const bids = strings(n["tender-value"]).map(Number).filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  return {
    ...common(n),
    winners: [...new Set(localizedList(n["winner-name"]))],
    winnerIds: [...new Set(strings(n["winner-identifier"]))],
    winnerSize: strings(n["winner-size"])[0] ?? null,
    tenderers: [...new Set(localizedList(n["organisation-name-tenderer"]))],
    bids,                                   // alla anbudssummor, stigande
    currency: strings(n["tender-value-cur"])[0] ?? "SEK",
    value: num(n["result-value-notice"]) ?? num(n["total-value"]) ?? num(n["framework-value-notice"]),
    offers: num(n["received-submissions-type-val"]),
    decided: day(strings(n["winner-decision-date"]).sort()[0]),
    signed: day(strings(n["contract-conclusion-date"]).sort().at(-1)),
    procedureType: strings(n["procedure-type"])[0] ?? null,
  };
}

/** Slår ihop nyhämtat med sparat, returnerar nya poster. */
function merge(file, fetched, keepDays, keep = () => true) {
  const old = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { items: [] };
  const oldItems = old.items ?? old.tenders ?? [];
  const firstRun = oldItems.length === 0;
  const known = new Map(oldItems.filter(keep).map((t) => [t.id, t]));
  const now = new Date().toISOString();
  const fresh = [];
  for (const t of fetched) {
    const prev = known.get(t.id);
    if (prev) known.set(t.id, { ...prev, ...t, firstSeen: prev.firstSeen });
    else { const item = { ...t, firstSeen: now }; known.set(t.id, item); fresh.push(item); }
  }
  const cutoff = new Date(Date.now() - keepDays * 864e5).toISOString().slice(0, 10);
  const items = [...known.values()]
    .filter((t) => (t.published ?? "9999") >= cutoff)
    .sort((a, b) => (b.published ?? "").localeCompare(a.published ?? ""));
  return { items, fresh: firstRun ? [] : fresh, now };
}

// Endast utvalda beställare (t.ex. Trafikverket). Tom lista = alla.
const buyers = (config.buyers ?? []).map((b) => b.toLowerCase());
const buyerOk = (x) => !buyers.length || buyers.some((b) => (x.buyer ?? "").toLowerCase().includes(b));

// 1. Pågående upphandlingar
const kw = (config.keywords ?? []).map((k) => k.toLowerCase());
let tenders = (await search(`${base(config.daysBack)} SORT BY publication-date DESC`, TENDER_FIELDS))
  .map(normalizeTender).filter((t) => !NON_TENDER_TYPES.test(t.type) && buyerOk(t));
if (config.requireKeyword && kw.length) tenders = tenders.filter((t) => kw.some((k) => t.title.toLowerCase().includes(k)));
// Kommers: annonser och efterannonser som ofta saknas i TED
const oldAwards = existsSync("docs/awards.json") ? JSON.parse(readFileSync("docs/awards.json", "utf8")).items ?? [] : [];
let kommers = { tenders: [], awards: [] };
try {
  kommers = await fetchKommers({ knownAwardIds: new Set(oldAwards.filter((a) => a.source === "kommers").map((a) => a.id)) });
  console.log(`Kommers: ${kommers.tenders.length} upphandlingar, ${kommers.awards.length} nya tilldelningar.`);
} catch (e) { console.warn("Kommers kunde inte hämtas:", e.message); }
tenders.push(...kommers.tenders);
const T = merge("docs/data.json", tenders, 365, (t) => !NON_TENDER_TYPES.test(t.type ?? "") && buyerOk(t));

// 2. Tilldelningar
const A = merge("docs/awards.json",
  (await search(`${base(config.awardsDaysBack ?? 730)} AND notice-type IN (can-standard can-social can-desg can-tran veat) SORT BY publication-date DESC`, AWARD_FIELDS))
    .map(normalizeAward).filter((a) => AWARD_TYPES.test(a.type) && buyerOk(a)).concat(kommers.awards),
  config.awardsDaysBack ?? 730, buyerOk);

// Samma upphandling från båda källorna: behåll TED-posten (mer detaljer) men det tidigaste
// firstSeen, så att den inte räknas som ny en gång till.
const normTitle = (s) => (s ?? "").toLowerCase().replace(/^kopia av /, "").replace(/[^a-zåäö0-9]/g, "");
function dedupe(R, keyOf) {
  const groups = new Map();
  for (const x of R.items) { const k = keyOf(x); if (!k) continue; groups.set(k, [...(groups.get(k) ?? []), x]); }
  const drop = new Set();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const keep = g.find((x) => x.source !== "kommers") ?? g.sort((a, b) => (b.published ?? "").localeCompare(a.published ?? ""))[0];
    keep.firstSeen = g.map((x) => x.firstSeen).sort()[0];
    if (!keep.kommersRef) keep.kommersRef = g.find((x) => x.kommersRef)?.kommersRef;
    for (const x of g) if (x !== keep) drop.add(x);
  }
  R.items = R.items.filter((x) => !drop.has(x));
  R.fresh = R.fresh.filter((x) => !drop.has(x) && x.firstSeen === R.now);
}
dedupe(T, (t) => t.procedure ?? `t:${normTitle(t.title)}`);
dedupe(A, (a) => `t:${normTitle(a.title)}`);

// Koppla ihop: upphandling → tilldelning via procedure-identifier, Kommers-nummer eller titel
const awardByProc = new Map(A.items.filter((a) => a.procedure).map((a) => [a.procedure, a.id]));
const awardByRef = new Map(A.items.filter((a) => a.kommersRef).map((a) => [a.kommersRef, a.id]));
const awardByTitle = new Map(A.items.map((a) => [normTitle(a.title), a.id]));
for (const t of T.items) t.awardId = (t.procedure && awardByProc.get(t.procedure)) || (t.kommersRef && awardByRef.get(t.kommersRef)) || awardByTitle.get(normTitle(t.title)) || null;

writeFileSync("docs/data.json", JSON.stringify({ updated: T.now, count: T.items.length, items: T.items }, null, 1));
writeFileSync("docs/awards.json", JSON.stringify({ updated: A.now, count: A.items.length, items: A.items }, null, 1));
writeFileSync("new.json", JSON.stringify({ tenders: T.fresh, awards: A.fresh }));
console.log(`Upphandlingar: ${T.items.length} (nya ${T.fresh.length}). Tilldelningar: ${A.items.length} (nya ${A.fresh.length}).`);
