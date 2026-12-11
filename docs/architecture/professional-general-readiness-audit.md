# PR #38 — Verificarea completitudinii Devizului General, etapa 1

## Scop

Un deviz corect aritmetic nu este automat un deviz complet sau aprobat.
Pagina de audit separă trei stări:
- `checked` = verificare automată a unei proprietăți observabile din date;
- `review` = o decizie profesională/fiscală încă neconfirmată;
- `blocked` = lipsesc sursele ori există contradicții observabile.

Nu există un buton de aprobare și nici un flag final transmis Devizului General.
Sistemul generează o **diagnoză din datele curente**, nu o decizie salvată de profesionist.

## Verificări

- Identificarea obiectivului; valabilitate 2026 și MDL.
- Sursele pe obiect incluse și agregarea lor.
- Calculul construcțiilor provizorii, condițiilor de iarnă și rezervei.
- Deciziile TVA și SDNC; TVA nedeductibilă rămâne distinct „de verificat”.
- Coerența a 12 capitole și a totalurilor din Formularul nr. 9.
- Analiza cheltuielilor din capitolele 1, 9, 10, 11 și 12.
- Verificarea documentelor justificative, a avizelor și semnăturilor.

Important: **zero într-un capitol nu certifică neaplicabilitatea legală**.
O sumă pozitivă nu dovedește că toate costurile aferente au fost incluse.

Normativ de structură: CP L.01.01-2012, secțiunea 6 și Formularul nr. 9,
https://ednc.gov.md/cp-l-01-01-2012/.

## UI

Devize → Devize generale → devizul ales → la final, lângă
„Deschide Formularul nr. 9” există „Verifică completitudinea devizului”.
Pagina este separată, nu adaugă alte zeci de controale pe pagina lungă.

## Toate testele manuale

1. Deschide un Deviz General 2026 în MDL cu calcule validate. Apasă „Verifică completitudinea devizului”; verifică grupurile de stări și explicațiile.
2. Un capitol 10, 11 sau 12 cu total zero trebuie să fie marcat „De verificat de specialist”, nu „verificat automat”.
3. Lipsa codului de obiectiv trebuie să apară la identificare ca „De verificat”.
4. Dacă se invalidează rezerva, TVA sau o sursă inclusă, statusul respectiv trebuie să devină „incomplet”, fără vreun buton de aprobare.
5. Când SDNC este „Nu se aplică”, auditul recunoaște decizia, fără a inventa valoarea SDNC.
6. Dacă SDNC este calculat, auditul arată suplimentar că integrarea în total și TVA necesită clarificare.
7. Revenirea la Formularul nr. 9 trebuie să păstreze starea **NEAPROBAT**.
8. Pentru devize cu alte monede sau din afara anului 2026, regimul fiscal curent este marcat blocat.

## Nu este implementat încă

- Salvarea aprobărilor profesionale pe fiecare cheltuială.
- Includerea TVA nedeductibile și tratamentul definitiv SDNC.
- Versiuni înghețate, semnături și document oficial aprobat.
- Exportul tuturor formularelor normative cerute.

Nu sunt necesare migrări SQL: auditul este doar de citire.
