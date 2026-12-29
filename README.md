# Brin Kvintet

Aplikacija za člane benda: špili, vaje, pesmi in setliste (oder v živo).
Ozvočenje (vhodi, izhodi, oprema) je ločena stran v mapi `ozvocenje/`: https://rmohoric.github.io/brin-kvintet/ozvocenje/
Stran: https://rmohoric.github.io/brin-kvintet/

- Podatki so v Firebase (Firestore). Ureja samo skrbnik (prijava z Googlom).
- Besedila vidijo le člani s seznama (Pesmi → Skrbnik).
- `firestore.rules` – pravila baze (objavljena v Firebase konzoli).
- Potrditve špilov in vaj: odgovori članov so v zbirki `odgovori`, naprave za obvestila v `obvestila`.
- Obvestila: `sw.js` jih pokaže, pošlje jih Google Apps Script iz mape `skripta/`. Naslov skripte in javni ključ sta v `firebase-config.js` (`pushUrl`, `vapidKey`); brez njiju je ta del skrit.
- Note: člani s seznama v Pesmi → Skrbnik namesto besedil vidijo svoje note. Naložijo jih sami pri pesmi (PDF ali slike); shranjene so v zbirkah `note` in `noteStrani`, vsak vidi samo svoje. PDF v slike pretvori `pdfjs/` (pdf.js 4.10.38, licenca Apache 2.0).
- Brez interneta: `sw.js` shrani stran v telefon, podatke hrani Firestore (IndexedDB), note so v predalu `brin-note`. Spremembe brez signala se pošljejo pozneje. »Vodi vse«, potrditve in obvestila rabijo internet. Ob novi različici Firebase v `index.html` jo popravi tudi v `sw.js` (`FBV`). Shranjeno ostane v telefonu tudi po posodobitvi; strani not se prenesejo enkrat (REST, da niso še v Firestorovem predpomnilniku).
