# Subskrypcje 💳

Prywatna aplikacja webowa do ogarnięcia cyklicznych płatności: Netflix, Spotify, chmura, siłownia, raty za sprzęt, czesne, rachunki…

- **Trzy rodzaje pozycji**: subskrypcja, raty (określona liczba płatności) i opłata stała (czynsz, prąd, czesne)
- **Raty**: harmonogram wszystkich rat, przy każdej przełącznik **opłacona / do zapłaty**, pasek postępu
  („opłacone 6 z 20”), kwota pozostała do spłaty i data ostatniej raty. Nieodhaczona rata po terminie
  pokazuje się jako zaległa. Przy dodawaniu rat, które już trwają, wcześniejsze raty są od razu oznaczane jako opłacone.
- **Opłaty stałe**: wpisujesz termin (np. mieszkanie do 16. dnia miesiąca), a gdy zapłacisz — nawet wcześniej —
  odhaczasz ten miesiąc przełącznikiem. Karta „Opłaty stałe” na przeglądzie pokazuje, co w tym miesiącu już opłacone,
  a nieodhaczony termin po terminie pokazuje się jako zaległy.
- **Przegląd**: ile wydajesz średnio miesięcznie i w ciągu roku, ile zostało do spłaty, ile w bieżącym miesiącu (i ile jeszcze do zapłaty), najbliższe płatności, wydatki według kategorii
- **Alerty**: płatność za X dni, koniec okresu próbnego (żeby zdążyć zrezygnować); zaległe raty i opłaty świecą się na czerwono w swoich kartach
- **Lista**: wyszukiwanie, filtry (rodzaj, aktywne / wstrzymane / anulowane, kategoria), sortowanie; przy ratach i opłatach stałych przełącznik bieżącego terminu
- **Kalendarz**: miesięczna siatka z płatnościami i sumą na dzień oraz na miesiąc
- **Cykle**: co tydzień, co miesiąc, co 3 i co 6 miesięcy, co rok (31. dzień → ostatni dzień krótszego miesiąca)
- **Waluty**: PLN, EUR, USD, GBP i inne, z kursami średnimi NBP pobieranymi automatycznie
- **Przypomnienia w telefonie**: eksport do kalendarza `.ics` (Google, iPhone, Outlook) z alarmem X dni przed płatnością
- **Kopia**: eksport/import JSON, eksport CSV dla Excela
- Działa na telefonie, możesz ją dodać do ekranu głównego jak aplikację (PWA). Działa też offline, ma jasny i ciemny motyw.

Bez frameworków, bez serwera i bez kroku budowania: zwykłe HTML, CSS i JS.

## Prywatność: kto widzi Twoje dane?

| Co | Gdzie leży | Kto widzi |
|---|---|---|
| Kod aplikacji (to repo) | GitHub Pages | każdy, kto zna adres; nie ma w nim żadnych danych |
| Twoje subskrypcje | `localStorage` Twojej przeglądarki | tylko Ty, na tym urządzeniu |
| Synchronizacja (opcjonalnie) | plik JSON w Twoim **prywatnym** repo | tylko Ty |
| Token GitHuba | `localStorage` Twojej przeglądarki | tylko Ty; wysyłany wyłącznie do `api.github.com` |

Aplikacja **odmawia** synchronizacji z publicznym repozytorium. Strona ma też `noindex`, więc wyszukiwarki jej nie indeksują.

> Dlaczego kod jest w osobnym repo niż dane? Na darmowym planie GitHub Pages publikuje strony tylko z publicznych repozytoriów,
> a strona z Pages jest zawsze publiczna. Dlatego kod (bez danych) jest jawny, a dane siedzą w osobnym, prywatnym repo.

## Uruchomienie na GitHub Pages

1. Wypchnij to repozytorium na GitHuba (np. jako `subskrypcje`).
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch**, wybierz `main` i `/ (root)`, potem **Save**.
3. Po ok. minucie aplikacja jest pod adresem `https://<twój-login>.github.io/subskrypcje/`.
4. Na telefonie otwórz ten adres i wybierz „Dodaj do ekranu głównego”.

## Synchronizacja telefon ↔ komputer (opcjonalnie)

1. Utwórz **prywatne** repozytorium na dane, np. `subskrypcje-dane` (zaznacz „Add a README”).
2. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
   - *Repository access*: **Only select repositories**, wybierz `subskrypcje-dane`
   - *Permissions → Repository permissions → Contents*: **Read and write**
   - ustaw datę wygaśnięcia (np. rok)
3. W aplikacji: **Ustawienia → Zapis w prywatnym repozytorium GitHub**, wpisz `twój-login/subskrypcje-dane` i token, kliknij **Połącz**.
4. Na drugim urządzeniu zrób to samo. Dane się połączą: przy konflikcie wygrywa nowsza zmiana danej pozycji, a usunięcia są zapamiętywane.

Każdy zapis to commit w repo z danymi, więc masz pełną historię zmian i możesz cofnąć dowolną z nich.

## Lokalnie

```bash
python3 -m http.server 8000   # potem http://localhost:8000
node --test tests/*.test.js   # testy logiki (daty, waluty, raty, łączenie danych, .ics)
```

## Struktura

```
index.html            szkielet strony i formularze
css/style.css         wygląd (jasny/ciemny, telefon/komputer)
js/core.js            logika bez DOM: cykle, daty, waluty, łączenie danych, eksport .ics
js/sync.js            zapis w prywatnym repo przez GitHub Contents API
js/app.js             interfejs
sw.js                 tryb offline (najpierw sieć, potem pamięć podręczna)
tests/core.test.js    testy (node:test, bez zależności)
```
