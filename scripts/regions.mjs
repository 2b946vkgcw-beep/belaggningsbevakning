// Kopplar TED-annonser till län via utförandeort (NUTS-kod) och, som reserv, länsbokstav/länsnamn i titeln.

// [NUTS3, länsbokstav, namn, sökord i titel]
const LAN = [
  ["SE110", "AB", "Stockholms län", ["stockholm"]],
  ["SE121", "C", "Uppsala län", ["uppsala"]],
  ["SE122", "D", "Södermanlands län", ["södermanland", "sörmland"]],
  ["SE123", "E", "Östergötlands län", ["östergötland"]],
  ["SE124", "T", "Örebro län", ["örebro"]],
  ["SE125", "U", "Västmanlands län", ["västmanland"]],
  ["SE211", "F", "Jönköpings län", ["jönköping"]],
  ["SE212", "G", "Kronobergs län", ["kronoberg"]],
  ["SE213", "H", "Kalmar län", ["kalmar"]],
  ["SE214", "I", "Gotlands län", ["gotland"]],
  ["SE221", "K", "Blekinge län", ["blekinge"]],
  ["SE224", "M", "Skåne län", ["skåne"]],
  ["SE231", "N", "Hallands län", ["halland"]],
  ["SE232", "O", "Västra Götalands län", ["västra götaland"]],
  ["SE311", "S", "Värmlands län", ["värmland"]],
  ["SE312", "W", "Dalarnas län", ["dalarna"]],
  ["SE313", "X", "Gävleborgs län", ["gävleborg"]],
  ["SE321", "Y", "Västernorrlands län", ["västernorrland"]],
  ["SE322", "Z", "Jämtlands län", ["jämtland", "härjedalen"]],
  ["SE331", "AC", "Västerbottens län", ["västerbotten"]],
  ["SE332", "BD", "Norrbottens län", ["norrbotten"]],
];

const byNuts = new Map(LAN.map(([n, , name]) => [n, name]));
const byLetter = new Map(LAN.map(([, l, name]) => [l, name]));
// NUTS2-områden som bara innehåller ett län
const nuts2 = new Map([["SE11", "Stockholms län"]]);

/** Returnerar lista med länsnamn för en annons. */
export function regionsFor(nutsCodes, title, buyer = "") {
  const out = new Set();
  for (const code of nutsCodes) {
    const c = String(code).toUpperCase();
    if (byNuts.has(c)) out.add(byNuts.get(c));
    else if (nuts2.has(c)) out.add(nuts2.get(c));
  }
  if (out.size) return [...out];

  // Reserv: "AC-län", "BD län", "AB län", "M-län", "(O län)"
  for (const m of title.matchAll(/(?:^|[\s(,])([A-Z]{1,2})[\s-]?län\b/g)) {
    if (byLetter.has(m[1])) out.add(byLetter.get(m[1]));
  }
  const t = `${title} ${/trafikverket/i.test(buyer) ? "" : buyer}`.toLowerCase();
  for (const [, , name, words] of LAN) if (words.some((w) => t.includes(w))) out.add(name);
  return [...out];
}

export const ALL_LAN = LAN.map(([, , name]) => name);

// Trafikverkets regionindelning (från 2023)
export const TRV_REGIONS = {
  "Norra": ["Norrbottens län", "Västerbottens län", "Jämtlands län", "Västernorrlands län"],
  "Mellersta": ["Dalarnas län", "Gävleborgs län", "Södermanlands län", "Uppsala län", "Värmlands län", "Västmanlands län", "Örebro län"],
  "Östra": ["Stockholms län", "Gotlands län"],
  "Sydöstra": ["Östergötlands län", "Jönköpings län", "Kalmar län"],
  "Västra": ["Västra Götalands län", "Hallands län"],
  "Södra": ["Skåne län", "Blekinge län", "Kronobergs län"],
};
export const trvRegionsFor = (lanList = []) =>
  Object.keys(TRV_REGIONS).filter((r) => lanList.some((l) => TRV_REGIONS[r].includes(l)));
