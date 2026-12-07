# Security policy

## Versioni supportate

La versione corrente è la **0.4.x**. Le segnalazioni vengono valutate sulla versione
distribuita su `https://glicemate.it`.

## Segnalare una vulnerabilità

Usa il **private vulnerability reporting** di GitHub:

<https://github.com/GabriPy/glicemate/security/advisories/new>

Non aprire una issue pubblica per vulnerabilità non ancora corrette e non inserire dati
sanitari, credenziali, token o dump del database nella segnalazione.

## Dipendenze

- La CI esegue `npm audit --omit=dev --audit-level=high` a ogni push e pull request.
- Le dipendenze di runtime sono aggiornate con priorità:
  - **high/critical** → correzione appena disponibile;
  - **moderate** → valutazione e aggiornamento pianificato;
  - **low/info** → aggiornamento ordinario.
- Gli upgrade major vengono fatti in commit dedicati, con typecheck, test, build e smoke
  test prima del deploy.

## Credenziali di terze parti

Glicemate non chiede mai la password Abbott/LibreView o LibreLinkUp. Per FreeStyle Libre
l'utente configura solo l'URL e l'**API Secret Header (SHA-1)** di Gluroo Global Connect.
GGC non offre token di sola lettura: il segreto può leggere e scrivere nell'intero gruppo
Gluroo. Va trattato come una password, conservato cifrato e revocato ricreando la
connessione GGC in caso di esposizione.

## Advisory residui

Alla data della versione 0.4.x:

- **Runtime (`npm audit --omit=dev`)**: nessuna vulnerabilità nota.
- **Solo sviluppo**: restano advisory **moderate** in `drizzle-kit`
  (`@esbuild-kit/esm-loader`/`esbuild`, usati da `db:generate`/`db:push`) e nella
  toolchain PWA (`workbox-build` → `glob`/`minimatch`). Non sono inclusi nell'immagine
  API di produzione e non espongono endpoint applicativi.

Le versioni sono bloccate dal `package-lock.json`; il deploy usa `npm ci`.
