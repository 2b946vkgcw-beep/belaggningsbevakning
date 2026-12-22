const UA = { "User-Agent": "Mozilla/5.0 (belaggningsbevakning)" };
const dec = (t) => t.replace(/&#(\d+);/g,(m,c)=>String.fromCharCode(c)).replace(/&#x([0-9a-f]+);/gi,(m,c)=>String.fromCharCode(parseInt(c,16))).replace(/&nbsp;/g," ").replace(/&amp;/g,"&");
const strip = (t) => dec(t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
const B = "https://www.kommersannons.se/Notices/AwardNotices";
const first = await fetch(B, { headers: UA });
const cookie = (first.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).join("; ");
const html = await first.text();
const token = html.match(/name="__RequestVerificationToken" type="hidden" value="([^"]+)"/)[1];
const sel = html.match(/<select[^>]*name="SelectedProcuringEntity"[\s\S]*?<\/select>/)[0];
const tv = [...sel.matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].filter(m => /trafikverket/i.test(dec(m[2])));
console.log("TV-OPTION:", tv.map(m => m[1] + "=" + dec(m[2])).join(", "));
const rows = (t, kind) => t.split(`href="/Notices/${kind}/`).slice(1).map(p => ({ id: p.match(/^(\d+)/)[1], txt: strip(p.slice(0, 1400)).slice(0, 260) }));
const post = async (fields, kind = "AwardNotice", url = B) => {
  const body = new URLSearchParams({ __RequestVerificationToken: token, ...fields });
  const r = await fetch(url, { method: "POST", headers: { ...UA, cookie, "Content-Type": "application/x-www-form-urlencoded" }, body });
  const t = await r.text(); return [r.status, rows(t, kind), t];
};
const pe = tv[0]?.[1] ?? "";
for (const [label, f] of [
  ["A sök", { SelectedProcuringEntity: pe, SearchString: "beläggning" }],
  ["B sök+gamla", { SelectedProcuringEntity: pe, SearchString: "beläggning", SearchOldNotices: "true", PageIndex: "1", SortAscending: "false", NameSort: "" }],
  ["C E2", { SelectedProcuringEntity: pe, SearchString: "E2" }],
  ["D tank", { SelectedProcuringEntity: pe, SearchString: "tank", SearchOldNotices: "true", PageIndex: "1", SortAscending: "false" }],
  ["E TV sida 2 nyast", { SelectedProcuringEntity: pe, SearchOldNotices: "true", PageIndex: "2", SortAscending: "false" }],
]) {
  const [s, r] = await post(f);
  console.log(`\n== ${label}: status ${s}, ${r.length} rader`); r.filter(x=>/belägg|asfalt|tank|E2/i.test(x.txt)).slice(0, 40).forEach(x => console.log(" ", x.id, "|", x.txt.slice(0, 190)));
}
const d = await (await fetch("https://www.kommersannons.se/Notices/TenderNotice/23774", { headers: UA })).text();
console.log("\n=== E2 TENDER:", strip(d).slice(0, 3500));
