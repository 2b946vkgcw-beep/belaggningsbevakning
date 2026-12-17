// Hämtar beläggningsupphandlingar från TED (EU:s öppna annons-API) och sparar i docs/data.json.
// Körs av GitHub Actions. Skriver nya annonser till new.json så att arbetsflödet kan skapa notiser.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const config = JSON.parse(readFileSync("config.json", "utf8"));
const DATA = "docs/data.json";
const ENDPOINT = "https://api.ted.europa.eu/v3/notices/search";

const FULL_FIELDS = [
  "publication-number", "notice-title", "buyer-name", "buyer-city", "publication-date",
  "deadline-receipt-tender-date-lot", "classification-cpv", "notice-type", "links",
];
const CORE_FIELDS = ["publication-number", "notice-title", "buyer-name", "publication-date", "classification-cpv", "links"];

function ymd(d) { return d.toISOString().slice(0, 10).replaceAll("-", ""); }

function buildQuery() {
  const since = new Date(Date.now() - config.daysBack * 864e5);
  return `classification-cpv IN (${config.cpvCodes.join(" ")}) AND buyer-country = ${config.country} ` +
         `AND publication-date >= ${ymd(since)} SORT BY publication-date DESC`;
}

async function post(body) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`TED ${res.status}: ${text.slice(0, 500)}`), { status: res.status });
  return JSON.parse(text);
}

async function search() {
  const query = buildQuery();
  console.log("Fråga:", query);
  let fields = FULL_FIELDS;
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const body = { query, fields, page, limit: 100, scope: "ALL", paginationMode: "PAGE_NUMBER" };
    let json;
    try {
      json = await post(body);
    } catch (e) {
      if (e.status === 400 && fields === FULL_FIELDS) {
        console.warn("Fältlistan avvisades, försöker med grundfält:", e.message);
        fields = CORE_FIELDS; page--; continue;
      }
      throw e;
    }
    const notices = json.notices ?? [];
    all.push(...notices);
    if (notices.length < 100 || all.length >= (json.totalNoticeCount ?? 0)) break;
  }
  return all;
}

// TED-fält kan vara sträng, lista eller {"swe": [...], "eng": [...]}
function strings(v) {
  if (v == null) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (typeof v === "object") return Object.values(v).flatMap(strings);
  return [String(v)];
}
function localized(v) {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const l of ["swe", "SWE", "eng", "ENG"]) { const s = strings(v[l])[0]; if (s) return s; }
  }
  return strings(v)[0] ?? "";
}
const day = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

function normalize(n) {
  const id = n["publication-number"];
  const html = n.links?.html ?? {};
  const deadlines = strings(n["deadline-receipt-tender-date-lot"]).map(day).filter(Boolean).sort();
  return {
    id,
    // TED-titlar ser ut som "Sverige – Vägarbeten – Egentlig titel"
    title: localized(n["notice-title"]).replace(/^Sverige\s+[–-]\s+[^–]+?\s+[–-]\s+/, "") || "Utan titel",
    buyer: localized(n["buyer-name"]) || "Okänd beställare",
    city: localized(n["buyer-city"]),
    published: day(strings(n["publication-date"])[0]),
    deadline: deadlines[0] ?? null,
    cpv: [...new Set(strings(n["classification-cpv"]))].sort(),
    type: strings(n["notice-type"])[0] ?? "",
    url: html.SWE ?? html.swe ?? html.ENG ?? `https://ted.europa.eu/sv/notice/-/detail/${id}`,
  };
}

const old = existsSync(DATA) ? JSON.parse(readFileSync(DATA, "utf8")) : { tenders: [] };
const known = new Map(old.tenders.map((t) => [t.id, t]));
const firstRun = old.tenders.length === 0;

const kw = (config.keywords ?? []).map((k) => k.toLowerCase());
let fetched = (await search()).filter((n) => n["publication-number"]).map(normalize);
if (config.requireKeyword && kw.length) {
  fetched = fetched.filter((t) => kw.some((k) => t.title.toLowerCase().includes(k)));
}

const now = new Date().toISOString();
const fresh = [];
for (const t of fetched) {
  const prev = known.get(t.id);
  if (prev) known.set(t.id, { ...prev, ...t, firstSeen: prev.firstSeen });
  else { const item = { ...t, firstSeen: now }; known.set(t.id, item); fresh.push(item); }
}

// Behåll ett år bakåt
const cutoff = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
const tenders = [...known.values()]
  .filter((t) => (t.published ?? "9999") >= cutoff)
  .sort((a, b) => (b.published ?? "").localeCompare(a.published ?? ""));

writeFileSync(DATA, JSON.stringify({ updated: now, count: tenders.length, tenders }, null, 1));
writeFileSync("new.json", JSON.stringify(firstRun ? [] : fresh));
console.log(`Totalt ${tenders.length}, nya ${fresh.length}${firstRun ? " (första körningen – inga notiser)" : ""}`);
