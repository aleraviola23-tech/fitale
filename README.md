# ALEFIT

App per tracciare l'allenamento in palestra: carichi, ripetizioni e tempo, con le schede **Petto + Schiena**, **Gambe** e **Braccia**.
Funziona su iOS, Android e web (Expo + Expo Router + Reanimated). Il design segue il canvas MagicPath approvato: tema scuro, vetro senza bordi, accento lime, scritta ALEFIT in Russo One (FIT colorato).

## Cosa fa

- **Splash** con ALEFIT (lettere che entrano una alla volta) e "by aleraviola". Tocca la scritta in alto in Home per rivederla.
- **Home**: settimana con indicatore che scivola sul giorno, allenamenti fatti e in programma, schede con gli esercizi.
- **Allenamento**: cronometro (con pausa), carico e ripetizioni con − / +, "Completa serie", recupero con anello e ±15 s, tabella serie con il confronto con l'ultima volta, riepilogo finale.
- **Progressi**: grafico che si disegna da solo per carico, ripetizioni, volume e tempo; record, medie e storico.
- **Esercizi modificabili**: nome, attrezzo, muscoli, serie, ripetizioni, recupero, carico iniziale, tips e animazione. Le schede si creano, rinominano, riordinano e si assegnano ai giorni della settimana.
- **Programma a ciclo**: le schede si ripetono in ordine (es. Petto + Schiena, riposo, Braccia, riposo) qualunque giorno sia, più le schede "una volta a settimana" (Gambe). Un allenamento saltato resta in programma. In alternativa, giorni fissi della settimana.
- **Progressione**: doppia progressione sul range di ripetizioni (es. 6-8). Se chiudi tutte le serie al massimo, la volta dopo propone +1 incremento; due volte sotto il range, propone di scaricare del 10%. L'incremento (0,5 / 1 / 1,25 / 2 / 2,5 / 5 kg) si sceglie per esercizio.
- **Durante la serie**: carico e ripetizioni si scrivono toccando il numero o tenendo premuto − / +; restano visibili durante il recupero; sensazione della serie (facile / giusta / al limite); serie correggibili ed extra; nota per esercizio; record (carico ed e1RM) festeggiati subito; schermo sempre acceso.
- **Storico**: ogni allenamento si apre, si corregge o si elimina; si possono registrare allenamenti dimenticati.
- **Profilo**: nome, programma, obiettivo settimanale, peso corporeo, backup (esporta / importa JSON).
- I dati restano **sul telefono** (AsyncStorage): esporta un backup ogni tanto. Supabase si può aggiungere più avanti.

## Provarla

```bash
npm install
npx expo start
```

Poi inquadra il QR con **Expo Go** (iPhone: app Fotocamera; Android: app Expo Go). Se il telefono non è sulla stessa rete del computer usa `npx expo start --tunnel`.
Per il browser: `npx expo start --web`, oppure `npm run build:web` e pubblica la cartella `dist/`.

## Animazioni degli esercizi (ExerciseDB)

Senza chiave l'app mostra l'animazione 3D del design. Per le GIF reali:

1. Crea un account su RapidAPI e abbonati a **ExerciseDB** (c'è un piano gratuito).
2. Copia `.env.example` in `.env.local` e incolla la chiave in `EXPO_PUBLIC_EXERCISEDB_KEY`.
3. Riavvia `npx expo start`.

Ogni esercizio ha un campo "Nome su ExerciseDB (inglese)" usato per la ricerca, oppure puoi incollare un link diretto a una GIF.

## Sviluppo

```bash
npm run typecheck   # TypeScript
npm test            # test della logica di allenamento (node --test)
npm run build:web   # export web statico in dist/
```

Struttura: `src/app` (schermate, Expo Router), `src/components` (UI e animazioni), `src/lib` (dati, salvataggio, logica della sessione).

## Notifiche a fine recupero

- **App (Expo Go / build):** notifica locale, arriva anche a telefono bloccato.
- **Web app (link GitHub Pages):** beep e banner quando l'app è aperta. Per la notifica anche quando sei in un'altra app c'è un piccolo server gratuito su Cloudflare (`worker/`), che il workflow pubblica da solo se il repo ha i secret `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers") e `CLOUDFLARE_ACCOUNT_ID`. Su iPhone serve iOS 16.4+ e la web app aggiunta alla schermata Home.
