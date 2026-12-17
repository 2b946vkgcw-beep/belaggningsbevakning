// Skapar ett GitHub-ärende per ny upphandling/tilldelning → pushnotis i GitHub-appen.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const { tenders = [], awards = [] } = JSON.parse(readFileSync("new.json", "utf8"));
const msek = (v) => (v ? `${(v / 1e6).toLocaleString("sv-SE", { maximumFractionDigits: 1 })} MSEK` : "–");
const gh = (...args) => { try { execFileSync("gh", args, { stdio: "inherit" }); } catch (e) { console.warn(e.message); } };

gh("label", "create", "ny-upphandling", "--color", "FBCA04", "--force");
gh("label", "create", "tilldelning", "--color", "0E8A16", "--force");

for (const t of tenders.slice(0, 25)) {
  gh("issue", "create", "--label", "ny-upphandling",
    "--title", `${t.buyer}: ${t.title}`.slice(0, 240),
    "--body", [
      `**Beställare:** ${t.buyer}${t.city ? ` (${t.city})` : ""}`,
      `**Publicerad:** ${t.published ?? "–"}`,
      `**Sista anbudsdag:** ${t.deadline ?? "se annonsen"}`,
      t.estimated ? `**Uppskattat värde:** ${msek(t.estimated)}` : "",
      `**CPV:** ${t.cpv.join(", ")}`, "", `[Öppna annonsen i TED](${t.url})`,
    ].filter(Boolean).join("\n"));
}

for (const a of awards.slice(0, 25)) {
  gh("issue", "create", "--label", "tilldelning",
    "--title", `🏆 ${a.winners.join(", ") || "Tilldelad"} vann: ${a.buyer} – ${a.title}`.slice(0, 240),
    "--body", [
      `**Beställare:** ${a.buyer}`,
      `**Vinnare:** ${a.winners.join(", ") || "–"}`,
      `**Kontraktsvärde:** ${msek(a.value)}`,
      `**Antal anbud:** ${a.offers ?? "–"}`,
      a.bids.length ? `**Anbudssummor:** ${a.bids.map(msek).join(" · ")}` : "",
      a.tenderers.length ? `**Anbudsgivare:** ${a.tenderers.join(", ")}` : "",
      `**Tilldelningsbeslut:** ${a.decided ?? "–"} · **Avtal tecknat:** ${a.signed ?? "–"}`,
      "", `[Öppna i TED](${a.url})`,
    ].filter(Boolean).join("\n"));
}
