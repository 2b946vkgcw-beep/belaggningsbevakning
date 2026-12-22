# Beläggningsbevakning

Bevakar offentliga upphandlingar inom underhållsbeläggning och asfalt. Allt sköts från iPhone, ingen Mac behövs.

- **Hämtning:** GitHub Actions hämtar annonser från TED (EU:s öppna annonsdatabas) varje morgon och vardagar vid lunch.
- **Appen:** en webbapp på GitHub Pages som läggs på hemskärmen.
- **Notiser:** varje ny upphandling blir ett ärende (issue). GitHub-appen ger pushnotis.

## Datakällor

- **TED** (EU:s annonsdatabas): annonser och tilldelningar över EU:s tröskelvärden.
- **Kommers Annons** (kommersannons.se, Trafikverkets upphandlingsportal): Trafikverkets annonser och efterannonser, även sådant som saknas i TED (t.ex. Region Sydöstra och Södra). Efterannonser syns bara ca 30 dagar och sparas när de hämtas. Kommers anger bara lägsta och högsta anbud.

## Kom igång (på iPhone)
1. **Slå på GitHub Pages:** repot → *Settings* → *Pages* → *Source: Deploy from a branch* → `main` och mappen `/docs` → *Save*.
2. **Kör första hämtningen:** *Actions* → *Hämta upphandlingar* → *Run workflow*. Den första körningen fyller listan och skickar inga notiser.
3. **Lägg appen på hemskärmen:** öppna `https://<ditt-användarnamn>.github.io/<repo>/` i Safari → *Dela* → *Lägg till på hemskärmen*.
4. **Notiser:** installera GitHub-appen från App Store. Gå till repot → *Watch* → *All activity*, och slå på pushnotiser i appens inställningar.

## Ändra bevakningen
Redigera `config.json` (pennan i GitHub-appen eller på webben):
- `buyers`: bara dessa beställare hämtas (standard `["Trafikverket"]`; tom lista = alla, även kommuner)
- `cpvCodes`: vilka CPV-koder som söks
- `keywords` och `requireKeyword`: kräv att något av orden finns i titeln
- `daysBack`: hur långt bakåt sökningen går
- `country`: land (`SWE`)
- `notifyRegions`: Trafikverket-regioner som ger notis (standard `["Mellersta", "Norra", "Östra", "Sydöstra"]`; tom lista = hela Sverige). Poster utan känt län ger alltid notis.
- `notifyTank`: `false` = ingen notis om rena tankbeläggningar
- `notifyMarking`: `false` = ingen notis om rena vägmarkeringar
- `awardsDaysBack`: hur långt bakåt tilldelningar hämtas (standard 730 dagar)

## Tilldelningar
Fliken 🏆 *Tilldelningar* visar meddelanden om tilldelning från TED: vinnare, kontraktsvärde, alla anbudssummor,
anbudsgivare, antal anbud, datum för tilldelningsbeslut och avtal.
Statistiken överst visar vem som vunnit flest kontrakt i urvalet.

Tilldelningsmeddelandet publiceras först när avtalet är tecknat. Själva **tilldelningsbeslutet** är en allmän
handling. Knappen *Begär ut tilldelningsbeslut* öppnar ett färdigt mejl, till Trafikverkets registratur när
beställaren är Trafikverket. Knappen visas också på stängda upphandlingar som ännu inte har någon tilldelning.

## Regioner och län
Väljaren *📍* filtrerar på Trafikverkets regioner (Norra, Mellersta, Östra, Sydöstra, Västra, Södra) eller enskilda län.
Standard är **⭐ Mina regioner** (Mellersta, Norra, Östra, Sydöstra). Länet hämtas från TED:s utförandeort, med titel och beställarnamn som reserv.

## I appen
- *Dölj tank* (på från början) döljer rena tankbeläggningar. Blandade jobb, t.ex. "tankbeläggning och massabeläggning", visas.
- *Dölj vägmarkering* (på från början) döljer rena vägmarkeringsjobb. Blandade jobb, t.ex. "Asfalt och Linjemålning", visas.
- Tryck på ☆ för att bevaka en upphandling. Fliken *Bevakade* sorteras på sista anbudsdag.
- I detaljvyn lägger 📅 sista anbudsdag i iPhones Kalender med en påminnelse 3 dagar innan.
- Anteckningar och bevakningar sparas på telefonen.

## Begränsning
TED täcker upphandlingar över EU:s tröskelvärden samt frivilligt annonserade. Mindre kommunala
upphandlingar annonseras ofta bara i svenska databaser (e-Avrop, Mercell/TendSign, Kommers m.fl.).

`ios/` innehåller en native SwiftUI-version som kräver Mac och Xcode. Den behövs inte för webbappen.
