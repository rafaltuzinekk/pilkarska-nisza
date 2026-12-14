# Projekt: Piłkarska Nisza (Hub 3 codziennych gier piłkarskich PL)

## Cel i styl
- Polska aplikacja webowa z 3 codziennymi grami piłkarskimi resetującymi się o północy czasu polskiego (`Europe/Warsaw`).
- Język całego interfejsu: wyłącznie polski.
- Styl ogólny: ciemny minimalizm (`#121212` tło, `#1E1E1E` karty, wysuwany sidebar z kalendarzem serii i licznikiem do północy), bez zbędnego tekstu i przeładowanych kafelków.
- Design musi działać perfekcyjnie najpierw na telefonie (mobile-first), potem na desktopie.

## Stack technologiczny
- Next.js (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui.
- Baza danych: PostgreSQL w Supabase (klient `@supabase/supabase-js`, migracje SQL w `supabase/migrations/`).
- Testy logiki: Vitest dla czystych funkcji w `lib/`.
- Projekt używa App Routera w głównym katalogu app/ (bez folderu src/).

## Tryby gry (twarde reguły biznesowe)
1. **Piłkarska Nisza (tryb flagowy):**
   - 5 pytań dziennie, 25 sekund na pytanie.
   - ZAKAZ wyświetlania rozwijanej listy podpowiedzi podczas wpisywania.
   - Obsługa literówek/aliasów: jeśli wpis dokładnie pasuje do odpowiedzi z puli -> zatwierdź od razu na 1. Enter. Jeśli pasuje dopiero po fuzzy-match/aliasie -> podmień tekst w inpucie na nazwę kanoniczną i pokaż komunikat „Wciśnij Enter, aby zatwierdzić”; dopiero 2. Enter wysyła odpowiedź. Jeśli zegar dojdzie do 0:00 przed 2. Enterem -> 0 pkt.
   - Odpowiedź spoza poprawnej puli: krótki komunikat + animacja potrząśnięcia, gracz może wpisywać dalej do końca czasu.
   - Progi: Trybuna (10), Ławka (30), Wyjściowa 11 (55), Kapitan (85), Złota Piłka (100 — dokładnie 1 najrzadsza odpowiedź w pytaniu).
   - Kumulatywna animacja (0–500 pkt): poziomy bieg piłkarza przez 6 scenerii od łąki aż po stadion finałowy + końcowy histogram sumy punktów graczy.
2. **W Okienko:** 5 nietypowych pytań wyłącznie liczbowych dziennie, bez limitu czasu, logarytmiczna punktacja (Exact / 3× / 10×) + krzywa rozkładu odpowiedzi graczy.
3. **More / Less:** 3 kategorie × 5 par dziennie (15 rund), brak odpadania przy błędzie, licznik poprawnych odpowiedzi pośrodku, karty w barwach klubowych/reprezentacyjnych (z opcjonalnym polem `image_url`).

## Zasady pracy agenta
- Zawsze planuj zmiany przed pisaniem kodu.
- Nie zmieniaj logiki istniejących trybów bez wyraźnego polecenia.
- Po każdej zmianie w kodzie uruchom `npm run build` oraz testy (jeśli istnieją), aby upewnić się, że nie ma błędów TypeScriptu.
- Na koniec każdego ukończonego zadania krótko wypisz w 3–5 punktach, co zmieniłeś i dlaczego (uczę się architektury projektu).