import { fetchKommers } from "./kommers.mjs";
const k = await fetchKommers();
console.log("TENDERS", k.tenders.length);
for (const t of k.tenders) console.log(" ", t.id, t.published, "dl", t.deadline, "per", t.start, t.end, "est", t.estimated, "cpv", t.cpv.join(","), "reg", t.regions.join(","), "proc", (t.procedure ?? "").slice(0, 8), "|", t.title.slice(0, 60));
console.log("AWARDS", k.awards.length);
for (const a of k.awards) console.log(JSON.stringify(a));
