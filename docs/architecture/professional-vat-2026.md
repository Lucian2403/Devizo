# M8.5D3 — TVA în Devizul General, etapă preliminară PR #36A

## Domeniu

- Republica Moldova, evaluări din 2026, monedă MDL. Valabilitatea fiscală pentru alte date trebuie configurată separat.
- Cota-standard de 20%: Codul fiscal nr. 1163/1997, art. 96 lit. a).
- Regimurile scutite: Codul fiscal, art. 103 și 104. Acestea sunt decizii documentate, **nu** presupuneri în funcție de tipul clădirii.
- Normativ de deviz: CP L.01.01-2012, pct. 4.3.2.7–4.3.2.9 și 6.13–6.15 (E-DNC).
- Surse: https://ednc.gov.md/cp-l-01-01-2012/ ; https://www.legis.md/cautare/downloadpdf/149766 ; https://sfs.md/ro/intrebare-baza-de-date-generalizare/11 .

## Limite explicite

1. **Nu** se aplică 20% automat totalului general ori SDNC; SDNC 2026 este o contribuție anuală distinctă, cu bază fiscală proprie.
2. Cota-standard este calculabilă numai după selectarea explicită a statutului de plătitor TVA, confirmarea prețurilor fără TVA și justificarea fiecărei alocări impozabile pe cele patru coloane.
3. Pentru fiecare coloană, suma impozabilă trebuie să fie nenegativă și să nu depășească totalul curent al coloanei din capitolele 1–12 plus rezervă. Nu există includere automată a coloanelor.
4. Prețurile cu TVA inclus ori amestecate blochează calculul automat de 20%, prevenind dublarea.
5. Scutirea cu/fără drept de deducere și neînregistrarea nu adaugă TVA colectată în acest modul. **Nu** rezultă că TVA nedeductibilă din prețurile de achiziție ar fi zero.
6. Cotele reduse, tratamentele speciale și orice caz fiscal neclar rămân în verificare; nu se inventează cote sau scutiri.
7. Decizia este versionată și legată de sumele curente prin sourceSignature. Schimbarea valorii unei coloane, a rezervei, a monedei ori datei devizului o invalidează până la reconfirmare.
8. Se păstrează precizia decimal.js; TVA este rotunjită la bani doar după însumarea bazei. Nu se introduce automat în **Total Deviz General**.
9. Nicio stare din PR #36A nu confirmă că Forma nr. 9 este completă sau că devizul poate fi aprobat.
10. Semnătura sursei include și identitatea surselor (pozițiile incluse, devizele locale incluse prin fiecare deviz pe obiect, amprenta deterministă SHA-256 a rezultatului complet al calculului local — componente, decizii, reguli și surse aplicate, nu doar subtotalul) și proveniența deciziilor de construcții provizorii, condiții de iarnă și rezervă (id + data actualizării). Înlocuirea unei surse sau schimbarea internă a calculului ei invalidează decizia TVA chiar dacă totalurile rămân identice; denumirile și alte metadate de prezentare nu o schimbă. Deciziile salvate anterior nu sunt modificate sau șterse; la prima afișare după actualizare apar ca „Revalidați decizia TVA” și trebuie reconfirmate o singură dată.
11. Același deviz local nu poate fi inclus de două ori în devizul general, nici prin devize pe obiect diferite. Adăugarea sau reincluderea este refuzată pe server, în tranzacție, sub un lock consultativ PostgreSQL per organizație (`pg_advisory_xact_lock`) luat de toate mutațiile devizului general și ale devizului pe obiect, deci și la cereri concurente (fără migrare). Conflictele existente marchează devizul general ca incomplet, fără a șterge sau ignora date.

## Testare manuală

- Aplicați migrarea 0030 și politica 0014 **numai în baza de dezvoltare**.
- Deschideți un Deviz General 2026 MDL complet, cu rezervă calculată. În secțiunea „TVA”, selectați cotă-standard, înregistrat TVA și „Fără TVA — confirmat”.
- Introduceți câte o alocare impozabilă validă (nu mai mare decât disponibilul coloanei). La baza totală de 1.000 MDL, TVA preliminară afișată trebuie să fie 200 MDL.
- Încercați bază negativă, mai mare decât coloana, prețuri cu TVA inclus și statut neconfirmat: salvarea trebuie refuzată.
- Salvați o decizie scutită cu temei legal și confirmare fiscală: baza numerică anterioară trebuie eliminată; nu se afișează o sumă TVA dedusă automat.
- Modificați un deviz pe obiect sau categoria rezervei și reîncărcați: calculul vechi devine nevalid până la reconfirmare.

## Pentru PR #36B

Trebuie stabilită baza fiscală completă și repartizarea cheltuielilor, inclusiv eventuale TVA nedeductibile și tratamentul SDNC în Formularul nr. 9, pe baza unui punct de vedere fiscal documentat. Nu există acum un total final sau un Formular nr. 9 aprobat.
