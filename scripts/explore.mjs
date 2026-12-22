const UA = { "User-Agent": "Mozilla/5.0 (belaggningsbevakning)" };
const dec = (t) => t.replace(/&#(\d+);/g,(m,c)=>String.fromCharCode(c)).replace(/&#x([0-9a-f]+);/gi,(m,c)=>String.fromCharCode(parseInt(c,16))).replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&auml;/g,"ä").replace(/&ouml;/g,"ö").replace(/&aring;/g,"å").replace(/&Auml;/g,"Ä").replace(/&Ouml;/g,"Ö").replace(/&Aring;/g,"Å");
const strip = (t) => dec(t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
for (const id of [21254, 21271, 21253]) {
  const d = await (await fetch(`https://www.kommersannons.se/Notices/AwardNotice/${id}`, { headers: UA })).text();
  console.log(`\n=== AWARD ${id}:`, strip(d).slice(0, 7000));
}
