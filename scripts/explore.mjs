const E="https://api.ted.europa.eu/v3/notices/search";
const F=["publication-number","notice-title","notice-type","publication-date","classification-cpv","winner-name","winner-decision-date","contract-duration-start-date-lot","contract-duration-end-date-lot","procedure-identifier","deadline-receipt-tender-date-lot"];
const run=async(q)=>{let all=[];for(let page=1;page<=5;page++){const r=await fetch(E,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:q,fields:F,limit:100,page,scope:"ALL",paginationMode:"PAGE_NUMBER"})});const t=await r.text();if(r.status!==200){console.log("ERR",r.status,t.slice(0,300));break;}const j=JSON.parse(t);all.push(...j.notices);if(j.notices.length<100)break;}return all;};
const sw=(v)=>typeof v==="object"&&v?(v.swe??v.SWE??Object.values(v)[0]):v;
const show=(n)=>{const t=String(sw(n["notice-title"])??"").replace(/^Sverige – [^–]+ – /,"");console.log([n["publication-number"],n["notice-type"],n["publication-date"]?.slice(0,10),"beslut:"+(n["winner-decision-date"]??[]).join(","),"period:"+(n["contract-duration-start-date-lot"]??[])[0]+"–"+(n["contract-duration-end-date-lot"]??[]).slice(-1)[0],"vinn:"+JSON.stringify(n["winner-name"]??"").slice(0,60),"cpv:"+(n["classification-cpv"]??[]).slice(0,4).join(" "),"proc:"+n["procedure-identifier"]].join(" | ")+"\n   "+t);};
const qs={
 "Sydöstra": 'buyer-name ~ Trafikverket AND notice-title ~ "Sydöstra*" AND publication-date >= 20250101',
 "E27/E26": 'buyer-name ~ Trafikverket AND notice-title ~ ("E27*" OR "E26*" OR "E2701" OR "E2702") AND publication-date >= 20250101',
 "proc H2602": 'procedure-identifier = 37d3deb1-2662-4e73-a89e-283bdc37ecec',
 "proc F2602": 'procedure-identifier = 3a78b555-d3b7-49ab-9181-6cf457368413',
 "proc tank H": 'procedure-identifier = 5148f1ec-5261-4450-b55b-3ff3f846b666',
};
const seen=new Set();
for(const [k,q] of Object.entries(qs)){const res=await run(q+" SORT BY publication-date DESC");console.log("\n== "+k+": "+res.length);
 for(const n of res){const t=String(sw(n["notice-title"]));if(k==="Sydöstra"&&!/beläggning|asfalt/i.test(t))continue;if(k.startsWith("nuts")&&!/beläggning|asfalt|slitlager|E2/i.test(t))continue;if(k==="titel beläggning"&&!/E-län|E län|Östergöt|\bE\s?\d|Linköping|Norrköping/i.test(t))continue;if(seen.has(n["publication-number"]))continue;seen.add(n["publication-number"]);show(n);}}
