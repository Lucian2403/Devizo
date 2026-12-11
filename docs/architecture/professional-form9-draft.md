# PR #37 — Centralizator verificabil și Formularul nr. 9, proiect de lucru

## Temei

CP L.01.01-2012, Formular nr. 9, paginile tipărite 28–29 (PDF paginile 34–35):
https://ednc.gov.md/wp-content/uploads/2023/06/CP-L.01.01-2012.pdf

E-DNC indică ediția în vigoare, fără amendamente înregistrate:
https://ednc.gov.md/cp-l-01-01-2012/

Formularul arată capitolele, patru categorii monetare plus totalul, rezerva,
SDNC, TVA și un total general. În PDF, conținutul capitolelor este expres
**un exemplu**, nu o listă închisă de cheltuieli.

## Reguli implementate

- Devize pe obiect -> capitolele 1–12 ajustate, fără agregare repetată.
- Rezerva -> rând separat, verificarea matematică a fiecărei coloane și a totalului.
- TVA -> doar suma calculată și validată în modulul TVA 2026, fără reaplicarea
  cotei la întregul deviz; nu este repartizată fără temei pe coloanele formularului.
- SDNC -> contribuție anuală din regimul fiscal 2026, afișată informativ și
  separat. Nu este adăugată automat la totalul investiției sau în baza TVA.
- Recuperarea materialelor la construcții provizorii -> notă informativă,
  nu o deducere matematică inventată.
- Previzualizarea folosește **mii lei, două zecimale**; aritmetica internă
  rămâne decimală (rotunjirea se face numai la prezentare).
- Dacă sursa capitolelor nu coincide cu subtotalul sau rezerva nu corespunde
  bazei, toate sumele reconciliate sunt ascunse și apare eroarea.
- Evaluările în alte monede nu sunt convertite implicit.
- Aprobare blocată în această versiune: nu este Formular nr. 9 complet,
  semnat sau cu total fiscal final. Lipsesc verificarea unor cheltuieli,
  TVA nedeductibilă și clarificarea tratamentului SDNC anual față de forma 2012.

## Interfață

Devize -> Devize generale -> deviz -> secțiunea „Formularul nr. 9” ->
„Deschide Formularul nr. 9 (proiect de lucru)”.

Pe ecranul de previzualizare există „Imprimă / Salvează ca PDF”.
Browserul poate tipări sau salva pagina ca PDF, dar documentul păstrează
explicit starea **NEAPROBAT** și avertismentele.

## Testare manuală (într-un singur set)

1. Deviz MDL în 2026, capitole 1–12 complete, rezervă și TVA validată:
   verificați 12 rânduri și totalul egal cu subtotalul capitolelor + rezervă.
2. TVA validată cu bază de 1.000 MDL la 20%: rândul TVA este 200 MDL
   (0,20 mii lei), fără modificarea capitolelor.
3. SDNC 5.000 MDL anual: rând distinct de 5,00 mii lei, **neinclus**
   în totalul orientativ; totalul final rămâne „NEVALIDAT”.
4. Decizie SDNC „Nu se aplică”: apare motivul, fără contribuție numerică.
5. Schimbați o sursă a devizului: rândul TVA devine nevalidat, nu se
   recalculează automat pe noul total.
6. Anulați sau invalidați rezerva: documentul semnalează lipsa acesteia;
   totalul cu rezervă nu se mai afișează.
7. Imprimați/Salvați ca PDF: unitatea „mii lei”, denumirea, rubricile,
   semnalarea „NEAPROBAT” și avertismentele se păstrează.
8. Într-un deviz EUR sau evaluat în alt an, nu trebuie afișată în mod
   înșelător o sumă convertită în mii MDL.

Nu sunt migrări SQL noi pentru PR #37: modelul este o proiecție read-only
a datelor existente, nu un snapshot aprobat. Snapshoturile și aprobările
vor necesita un milestone separat.
