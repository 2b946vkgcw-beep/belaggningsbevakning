const urls = [
  "https://upphandling.trafikverket.se/Notice/NoticeList.aspx",
  "https://upphandling.trafikverket.se/Notices/NoticeList",
  "https://www.kommersannons.se/Notices/AwardNotice/17764",
];
for (const u of urls) {
  try {
    const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (belaggningsbevakning)" }, redirect: "follow" });
    const t = await r.text();
    console.log("\n=====", u, r.status, r.url, t.length);
    const text = t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    console.log("TEXT:", text.slice(0, 2500));
    console.log("LÄNKAR:", [...new Set(t.match(/href="[^"]*(Notice|notice|rss|Rss|export|Export)[^"]*"/g) || [])].slice(0, 40).join("\n"));
    console.log("FORMS:", (t.match(/<form[^>]*>/g) || []).join(" "), (t.match(/name="__VIEWSTATE"/) ? "VIEWSTATE" : ""));
  } catch (e) { console.log(u, "ERR", e.message); }
}
