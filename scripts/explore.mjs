const UA = { "User-Agent": "Mozilla/5.0 (compatible; belaggningsbevakning)" };
const ENT = { auml: "ä", ouml: "ö", aring: "å", Auml: "Ä", Ouml: "Ö", Aring: "Å", nbsp: " ", amp: "&" };
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#x([0-9a-f]+);/gi, (_, c) => String.fromCodePoint(parseInt(c, 16))).replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(+c)).replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m).replace(/\s+/g, " ");
for (const nid of [21254, 21271]) {
  const h = await (await fetch(`https://www.kommersannons.se/Notices/AwardNotice/${nid}`, { headers: UA })).text();
  const pid = h.match(/ProcurementId=(\d+)/)?.[1]; console.log("\n#### award", nid, "ProcurementId", pid);
  if (!pid) continue;
  for (const u of [`https://upphandling.trafikverket.se/Notice/AwardNotice/NoticeDetails.aspx?ProcurementId=${pid}`, `https://upphandling.trafikverket.se/Notice/NoticeOverview.aspx?ProcurementId=${pid}`]) {
    const r = await fetch(u, { headers: UA }); const t = text(await r.text());
    const i = t.indexOf("Efterannons"); console.log("\n==", u, r.status, r.url); console.log(t.slice(Math.max(0, t.indexOf("[KOM")), 6000));
    console.log("LÄNKAR:", [...new Set((await (await fetch(u, { headers: UA })).text()).match(/href="[^"]*(aspx|Notice)[^"]*"/g) || [])].slice(0, 25).join(" "));
  }
}
