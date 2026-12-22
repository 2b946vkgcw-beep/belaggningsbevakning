const E="https://api.ted.europa.eu/v3/notices/search";
const F=["publication-number","notice-title","notice-type","publication-date","classification-cpv","winner-name","winner-decision-date","contract-duration-start-date-lot","contract-duration-end-date-lot","procedure-identifier","deadline-receipt-tender-date-lot"];
const run=async(q)=>{let all=[];for(let page=1;page<=5;page++){const r=await fetch(E,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:q,fields:F,limit:100,page,scope:"ALL",paginationMode:"PAGE_NUMBER"})});const t=await r.text();if(r.status!==200){console.log("ERR",r.status,t.slice(0,300));break;}const j=JSON.parse(t);all.push(...j.notices);if(j.notices.length<100)break;}return all;};
const sw=(v)=>typeof v==="object"&&v?(v.swe??v.SWE??Object.values(v)[0]):v;
const show=(n)=>{const t=String(sw(n["notice-title"])??"").replace(/^Sverige – [^–]+ – /,"");console.log([n["publication-number"],n["notice-type"],n["publication-date"]?.slice(0,10),"beslut:"+(n["winner-decision-date"]??[]).join(","),"period:"+(n["contract-duration-start-date-lot"]??[])[0]+"–"+(n["contract-duration-end-date-lot"]??[]).slice(-1)[0],"vinn:"+JSON.stringify(n["winner-name"]??"").slice(0,60),"cpv:"+(n["classification-cpv"]??[]).slice(0,4).join(" "),"proc:"+n["procedure-identifier"]].join(" | ")+"\n   "+t);};
const qs={
 "titel beläggning": 'buyer-name ~ Trafikverket AND notice-title ~ "beläggning" AND publication-date >= 20240101',
 "titel E-län": 'buyer-name ~ Trafikverket AND notice-title ~ "E-län" AND publication-date >= 20240101',
 "titel Östergötland": 'buyer-name ~ Trafikverket AND notice-title ~ "Östergötlands" AND publication-date >= 20240101',
 "fritext E2 beläggning": 'buyer-name ~ Trafikverket AND FT ~ ("E2" AND "beläggning") AND publication-date >= 20240101',
 "nuts SE123": 'buyer-name ~ Trafikverket AND place-of-performance IN (SE123) AND publication-date >= 20250601',
};
const seen=new Set();
for(const [k,q] of Object.entries(qs)){const res=await run(q+" SORT BY publication-date DESC");console.log("\n== "+k+": "+res.length);
 for(const n of res){const t=String(sw(n["notice-title"]));if(k.startsWith("nuts")&&!/beläggning|asfalt|slitlager|E2/i.test(t))continue;if(k==="titel beläggning"&&!/E-län|E län|Östergöt|\bE\s?\d|Linköping|Norrköping/i.test(t))continue;if(seen.has(n["publication-number"]))continue;seen.add(n["publication-number"]);show(n);}}
