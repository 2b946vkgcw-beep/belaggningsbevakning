# Beläggningsbevakning (iPhone)

SwiftUI-app som bevakar offentliga upphandlingar inom underhållsbeläggning/asfalt.

## Funktioner
- Hämtar annonser från **TED** (EU:s öppna annons-API, ingen nyckel krävs) filtrerat på CPV-koder för
  beläggning och vägunderhåll (45233220, 45233222, 45233223, 45233251, 45233252, 45233141, 45233142 m.fl.) och land.
- Lista med sök (beställare/ort/titel), filter "bara öppna", markering av olästa och nedräkning till sista anbudsdag.
- **Bevaka** en upphandling (svep höger) → påminnelse X dagar före sista anbudsdag.
- Bakgrundshämtning med notis när nya upphandlingar dyker upp.
- Anteckningar per upphandling, länk till annonsen, dela.
- Inställningar: CPV-koder, nyckelord, antal dagar bakåt, land, notiser.
- Allt lagras lokalt med SwiftData (iOS 17+).

## Bygga (kräver Mac med Xcode 15+)
```bash
brew install xcodegen
cd Belaggningsbevakning
xcodegen generate
open Belaggningsbevakning.xcodeproj
```
Välj ditt Team under *Signing & Capabilities*, byt gärna bundle-id (`se.example...`) och kör på din iPhone.
Bakgrundshämtning testas i Xcode via *Debug → Simulate Background Fetch*.

## Begränsning: datakällor
TED täcker upphandlingar över EU:s tröskelvärden (byggentreprenader ca 56 MSEK) samt frivilligt annonserade.
Många kommunala beläggningsupphandlingar ligger under tröskeln och annonseras bara i svenska
registrerade annonsdatabaser (e-Avrop, Mercell/TendSign, Kommers Annons, Pabliq m.fl.).
De flesta kräver avtal/API-nyckel. För att lägga till en källa: skapa en ny klient bredvid
`Services/TEDClient.swift` som returnerar `NoticeDTO` och anropa den i `TenderSync.refresh`.
