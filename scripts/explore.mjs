const H = { headers: { "User-Agent": "Mozilla/5.0 (belaggningsbevakning)" } };
const dec = (t) => t.replace(/&#(\d+);/g,(m,c)=>String.fromCharCode(c)).replace(/&#x([0-9a-f]+);/gi,(m,c)=>String.fromCharCode(parseInt(c,16))).replace(/&nbsp;/g," ").replace(/&amp;/g,"&");
const strip = (t) => dec(t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
for (const kind of ["AwardNotice", "TenderNotice"]) {
  const t = await (await fetch(`https://www.kommersannons.se/Notices/${kind}s`, H)).text();
  const i = t.indexOf(`/Notices/${kind}/`);
  console.log(`\n##### ${kind}s RAD:`, t.slice(i - 800, i + 1200).replace(/\s+/g, " "));
  console.log("FORM/SELECT names:", [...new Set(t.match(/name="[^"]+"/g) || [])].slice(0, 20).join(" "), "| form:", (t.match(/<form[^>]*>/g)||[]).join(" "));
  console.log("PAGINERING:", [...new Set(t.match(/href="[^"]*(page|Page|sida)[^"]*"/g) || [])].slice(0, 10).join(" "));
  // dela upp i block per länk
  const parts = t.split(`href="/Notices/${kind}/`).slice(1).map(p => { const id = p.match(/^(\d+)/)[1]; return { id, txt: strip(p.slice(0, 1500)).slice(0, 300) }; });
  console.log("ANTAL", parts.length);
  const tv = parts.filter(p => /Trafikverket/i.test(p.txt));
  console.log("TRAFIKVERKET", tv.length);
  const bel = tv.filter(p => /belägg|asfalt|tank|slitlager|ytbehandl|E2\b/i.test(p.txt));
  console.log(bel.map(p => p.id + " | " + p.txt.slice(0, 220)).join("\n"));
  if (kind === "AwardNotice" && bel.length) for (const p of bel.slice(0, 2)) {
    const d = await (await fetch(`https://www.kommersannons.se/Notices/AwardNotice/${p.id}`, H)).text();
    console.log(`\n=== DETALJ ${p.id}:`, strip(d).slice(0, 4500));
  }
  if (kind === "AwardNotice") { const x = parts.filter(p=>/Trafikverket/.test(p.txt)).map(p=>p.id).map(Number); console.log("TV id-intervall", Math.min(...x), Math.max(...x)); console.log("äldsta rad:", parts.at(-1)?.txt.slice(0,200)); }
}
