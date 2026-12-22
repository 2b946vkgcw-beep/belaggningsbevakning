const E="https://api.ted.europa.eu/v3/notices/search";
const q="buyer-name ~ Trafikverket AND notice-type IN (can-standard) AND classification-cpv IN (45233222 45233220) AND publication-date >= 20260101";
const post=async(fields,limit=1)=>{const r=await fetch(E,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:q,fields,limit,page:1,scope:"ALL",paginationMode:"PAGE_NUMBER"})});return [r.status,await r.text()];};
const [s0,t0]=await post(["publication-number","nonexistent-field-xyz"]);
console.log("FEL:", t0.slice(0,300)); 
const all=(t0.match(/supported values are:?\s*([\s\S]*?)\)?"?\s*[,}]\s*"?(?:error|status|$)/)?.[1]??t0);
const names=[...new Set(t0.match(/[a-z][a-z0-9]+(?:-[a-z0-9]+)+/g)||[])];
console.log("ANTAL", names.length);
console.log("TRÄFFAR:", names.filter(f=>/duration|start|end-date|period|renew|extension|option/i.test(f)).join(" "));
const cand=["contract-duration-start-date-lot","contract-duration-end-date-lot","contract-duration-period-lot","duration-period-value-lot","duration-start-date-lot","duration-end-date-lot","contract-start-date","contract-end-date","term-start-date-lot","term-end-date-lot","renewal-maximum-lot","options-description-lot","contract-duration-other-lot"];
const ok=[];for(const f of cand){const [s,t]=await post(["publication-number",f]);console.log(f,s);if(s===200)ok.push(f);}
const both=[...new Set([...ok, ...names.filter(f=>/duration|start-date|end-date/i.test(f))])];
if(both.length){const [s,t]=await post(["publication-number","notice-title",...both],8);const j=JSON.parse(t);for(const n of j.notices){const o={};for(const f of both)o[f]=n[f];console.log(n["publication-number"],(n["notice-title"]?.swe??"").slice(-60),JSON.stringify(o));}}
