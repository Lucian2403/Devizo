# Fluxul profesional pornind de la proiect

Proiect → obiecte de construcție → devize locale → devize pe obiect → deviz general.
Relațiile existente sunt refolosite (`construction_objects.project_id` cu cheie
compusă pe organizație); nu există migrări noi și nicio înregistrare existentă nu
este modificată.

## Reguli

- Un obiect nou poate fi creat într-un proiect al aceleiași organizații; mai multe devize locale pot folosi același obiect existent (nu se mai creează un obiect pentru fiecare deviz).
- Un obiect selectat trebuie să aparțină organizației și, în contextul unui proiect, aceluiași proiect. Altfel operația este refuzată și nu se creează nimic.
- Un deviz pe obiect conține doar devize locale ale obiectului său (regulă existentă).
- Un deviz general grupează devize pe obiect ale unui singur proiect. Proiectul rezultă din devizele pe obiect asociate (fără coloană nouă); obiectele fără proiect (date anterioare) se grupează doar între ele. Regula este verificată pe server, în tranzacție, sub același lock per organizație ca prevenirea duplicatelor.
- Unicitatea devizelor locale, prevenirea dublării și invalidarea TVA rămân neschimbate.

## Testare manuală (mediu de test)

1. **Proiecte** → creați un proiect → deschideți-l. În „Devize profesionale” adăugați obiectele „Bloc A” și „Bloc B” cu **Adaugă obiect**.
2. La „Bloc A” apăsați **Deviz local nou**: obiectul este preselectat; completați denumirea, lista, data, moneda → **Creează devizul**. Repetați: al doilea deviz local apare sub același obiect.
3. Pe pagina devizului local, **Proiect: …** duce înapoi la proiect.
4. Din proiect: **Deviz pe obiect nou** → alegeți „Bloc A” → adăugați ambele devize locale. Creați și unul pentru „Bloc B”.
5. **Deviz general nou** → adăugați devizul pe obiect al lui „Bloc A”; apoi încercați devizul pe obiect al unui alt proiect: este refuzat („aparține altui proiect”).
6. Revenirea la proiect arată devizul general listat. Oferte comerciale: **Ofertă nouă** funcționează ca înainte.
