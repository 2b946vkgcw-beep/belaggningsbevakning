const UA = { "User-Agent": "Mozilla/5.0 (compatible; belaggningsbevakning)" };
const ENT = { auml: "ä", ouml: "ö", aring: "å", Auml: "Ä", Ouml: "Ö", Aring: "Å", nbsp: " ", amp: "&" };
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#x([0-9a-f]+);/gi, (_, c) => String.fromCodePoint(parseInt(c, 16))).replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(+c)).replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m).replace(/\s+/g, " ");
for (const id of [23776, 23992]) { const t = text(await (await fetch(`https://www.kommersannons.se/Notices/TenderNotice/${id}`, { headers: UA })).text()); console.log(`\n=== ${id}:`, t.slice(0, 5000)); }
const t = text(await (await fetch(`https://www.kommersannons.se/Notices/TenderNotice/23774`, { headers: UA })).text());
console.log("\n=== NUTS-ställen i 23774:", [...t.matchAll(/.{80}\(\s*SE\d+\s*\).{20}/g)].map(m => m[0]).join("\n"));
