# FITALE

App per tracciare l'allenamento in palestra: carichi, ripetizioni e tempo, con le schede **Petto + Schiena**, **Gambe** e **Braccia**.
Funziona su iOS, Android e web (Expo + Expo Router + Reanimated). Il design segue il canvas MagicPath approvato: tema scuro, vetro senza bordi, accento lime, scritta FITALE in Russo One.

## Cosa fa

- **Splash** con FITALE (lettere che entrano una alla volta) e "by aleraviola". Tocca la scritta in alto in Home per rivederla.
- **Home**: settimana con indicatore che scivola sul giorno, allenamenti fatti e in programma, schede con gli esercizi.
- **Allenamento**: cronometro (con pausa), carico e ripetizioni con − / +, "Completa serie", recupero con anello e ±15 s, tabella serie con il confronto con l'ultima volta, riepilogo finale.
- **Progressi**: grafico che si disegna da solo per carico, ripetizioni, volume e tempo; record, medie e storico.
- **Esercizi modificabili**: nome, attrezzo, muscoli, serie, ripetizioni, recupero, carico iniziale, tips e animazione. Le schede si creano, rinominano, riordinano e si assegnano ai giorni della settimana.
- I dati restano **sul telefono** (AsyncStorage). Supabase si può aggiungere più avanti.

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
