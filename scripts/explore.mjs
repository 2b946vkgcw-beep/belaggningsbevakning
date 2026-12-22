const H = { headers: { "User-Agent": "Mozilla/5.0 (belaggningsbevakning)" } };
const strip = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g,(m,c)=>String.fromCharCode(c)).replace(/&#x([0-9a-f]+);/gi,(m,c)=>String.fromCharCode(parseInt(c,16))).replace(/&nbsp;|&#xA0;/g," ").replace(/\s+/g, " ");
const list = await (await fetch("https://upphandling.trafikverket.se/Notice/NoticeList.aspx", H)).text();
const i = list.indexOf("NoticeOverview.aspx?ProcurementId=");
console.log("RAD-HTML:", list.slice(i - 1500, i + 1500).replace(/\s+/g, " "));
const rows = [...list.matchAll(/ProcurementId=(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => [m[1], strip(m[2]).trim()]);
console.log("ANTAL LÄNKAR", rows.length);
console.log(rows.filter(r=>/belägg|asfalt|tank/i.test(r[1])).slice(0,40).map(r=>r.join(" ")).join("\n"));
for (const u of ["https://www.kommersannons.se/Notices/AwardNotices", "https://www.kommersannons.se/Notices/TenderNotices"]) {
  const r = await fetch(u, H); const t = await r.text();
  console.log("\n=====", u, r.status, t.length); console.log(strip(t).slice(0, 1500));
  console.log("LÄNKAR:", [...new Set(t.match(/href="[^"]*Notice[^"]*"/g) || [])].slice(0, 15).join(" "));
}
const ov = await (await fetch("https://upphandling.trafikverket.se/Notice/NoticeOverview.aspx?ProcurementId=" + (rows.find(r=>/belägg/i.test(r[1]))?.[0] ?? rows[0][0]), H)).text();
console.log("\n===== OVERVIEW", strip(ov).slice(0, 2500));
console.log("LÄNKAR:", [...new Set(ov.match(/href="[^"]*(Notice|Award|Tender)[^"]*"/gi) || [])].slice(0, 20).join(" "));
