// Skapar ett GitHub-ärende per ny upphandling/tilldelning → pushnotis i GitHub-appen.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

import { trvRegionsFor } from "./regions.mjs";

const config = JSON.parse(readFileSync("config.json", "utf8"));
const wanted = config.notifyRegions ?? [];
// Notis bara för valda Trafikverket-regioner. Poster utan känt län tas med så att inget missas.
// Ren tankbeläggning (samma regel som i appen)
const isTank = (x) => /tank/i.test(x.title) && !/massa|varm|asfalt|\babt?\b|\babs\b/i.test(x.title);
const inRegion = (x) => !wanted.length || !(x.regions ?? []).length || trvRegionsFor(x.regions).some((r) => wanted.includes(r));
const isMarking = (x) => /markering|linjemål|vägmålning/i.test(x.title) && !/beläggning|asfalt|massa/i.test(x.title);
const relevant = (x) => inRegion(x) && (config.notifyTank !== false || !isTank(x)) && (config.notifyMarking !== false || !isMarking(x));
const tag = (x) => { const r = trvRegionsFor(x.regions); return r.length ? `[${r.join("/")}] ` : ""; };

const all = JSON.parse(readFileSync("new.json", "utf8"));
const tenders = (all.tenders ?? []).filter(relevant);
const awards = (all.awards ?? []).filter(relevant);
console.log(`Notiser: ${tenders.length} upphandlingar, ${awards.length} tilldelningar (regioner: ${wanted.join(", ") || "alla"})`);
const msek = (v) => (v ? `${(v / 1e6).toLocaleString("sv-SE", { maximumFractionDigits: 1 })} MSEK` : "–");
const gh = (...args) => { try { execFileSync("gh", args, { stdio: "inherit" }); } catch (e) { console.warn(e.message); } };

gh("label", "create", "ny-upphandling", "--color", "FBCA04", "--force");
gh("label", "create", "tilldelning", "--color", "0E8A16", "--force");

for (const t of tenders.slice(0, 25)) {
  gh("issue", "create", "--label", "ny-upphandling",
    "--title", `${tag(t)}${t.buyer}: ${t.title}`.slice(0, 240),
    "--body", [
      `**Beställare:** ${t.buyer}${t.city ? ` (${t.city})` : ""}`,
      (t.regions ?? []).length ? `**Län:** ${t.regions.join(", ")}` : "",
      `**Publicerad:** ${t.published ?? "–"}`,
      `**Sista anbudsdag:** ${t.deadline ?? "se annonsen"}`,
      t.estimated ? `**Uppskattat värde:** ${msek(t.estimated)}` : "",
      `**CPV:** ${t.cpv.join(", ")}`, "", `[Öppna annonsen${t.source === "kommers" ? " i Kommers" : " i TED"}](${t.url})`,
    ].filter(Boolean).join("\n"));
}

for (const a of awards.slice(0, 25)) {
  gh("issue", "create", "--label", "tilldelning",
    "--title", `🏆 ${tag(a)}${a.winners.join(", ") || "Tilldelad"} vann: ${a.buyer} – ${a.title}`.slice(0, 240),
    "--body", [
      `**Beställare:** ${a.buyer}`,
      (a.regions ?? []).length ? `**Län:** ${a.regions.join(", ")}` : "",
      `**Vinnare:** ${a.winners.join(", ") || "–"}`,
      `**Kontraktsvärde:** ${msek(a.value)}`,
      `**Antal anbud:** ${a.offers ?? "–"}`,
      a.bids.length ? (a.bidRange ? `**Lägsta / högsta anbud:** ${a.bids.map(msek).join(" – ")}` : `**Anbudssummor:** ${a.bids.map(msek).join(" · ")}`) : "",
      a.tenderers.length ? `**Anbudsgivare:** ${a.tenderers.join(", ")}` : "",
      `**Tilldelningsbeslut:** ${a.decided ?? "–"} · **Avtal tecknat:** ${a.signed ?? "–"}`,
      "", `[Öppna i ${a.source === "kommers" ? "Kommers" : "TED"}](${a.url})`,
    ].filter(Boolean).join("\n"));
}
