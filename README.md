# Glicemate

Web app pubblica multi-utente per il monitoraggio della glicemia: legge i dati dal
provider **Gluroo**, permette di registrare **insulina, carboidrati e note**, tiene lo
storico dei **dispositivi** (sensori e penne) e invia **notifiche**. Ogni utente puo'
condividere i propri dati in sola lettura con un caregiver.

> **Nota importante.** Glicemate non e' un dispositivo medico e non fornisce consigli
> terapeutici. I dati mostrati hanno finalita' informative e non sostituiscono il parere
> di un professionista sanitario.

---

## Stack

| Livello   | Tecnologie                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| Frontend  | Vue 3, TypeScript, Vite 6, Tailwind CSS, Pinia, vue-router, vue-i18n, PWA, grafico SVG custom |
| Backend   | Node.js 22, TypeScript, Fastify 5, Drizzle ORM, Zod, Argon2id, otplib (TOTP)   |
| Database  | PostgreSQL 16                                                                  |
| Deploy    | Docker, Docker Compose, Caddy (reverse proxy + HTTPS automatico)               |

Principi trasversali: **sicurezza e privacy by design** (dati sanitari, GDPR art. 9),
tutto **dockerizzato**, **nessuna risorsa esterna a runtime** (eccetto Gluroo, SMTP e
web push), **i18n it/en fin dall'inizio**, timestamp in **UTC** e glicemia canonica in
**mg/dL**.

---

## Struttura del repository

```
glicemate/
  apps/
    api/           # backend Fastify + Drizzle
    web/           # frontend Vue 3 + Vite
  docker/          # Dockerfile, Caddyfile, backup, mock Gluroo
  docker-compose.yml         # stack di produzione
  docker-compose.dev.yml     # override per lo sviluppo (hot reload)
  .env.example               # tutte le variabili d'ambiente documentate
```

---

## Avvio rapido

### Con Docker (consigliato)

```bash
cp .env.example .env       # poi compila i segreti (SESSION_SECRET, ENCRYPTION_KEY, ...)
npm run compose:up         # build + avvio dello stack
```

L'app sara' su `http://localhost`. Il reverse proxy serve il frontend e inoltra `/api`
all'API; le migrazioni del database vengono applicate automaticamente all'avvio.

### Sviluppo in locale

```bash
npm install
cp .env.example .env
npm run db:generate        # genera le migrazioni Drizzle (solo dopo modifiche allo schema)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up glicemate-db -d
npm run dev:api            # API su http://localhost:3000
npm run dev:web            # frontend su http://localhost:5173 (proxy /api -> API)
```

### Sviluppo in Docker (hot reload + mock Gluroo)

```bash
npm run compose:dev
```

---

## Comandi principali

| Comando             | Descrizione                                          |
| ------------------- | ---------------------------------------------------- |
| `npm run dev:api`   | Avvia l'API in watch mode                            |
| `npm run dev:web`   | Avvia il frontend Vite                               |
| `npm run build`     | Build di tutti i workspace                           |
| `npm run typecheck` | Type-check di tutti i workspace                      |
| `npm run test`      | Esegue i test                                        |
| `npm run db:generate` | Genera una migrazione Drizzle dallo schema         |
| `npm run db:migrate`  | Applica le migrazioni manualmente                  |
| `npm run compose:up`  | Avvia lo stack di produzione                       |
| `npm run compose:dev` | Avvia lo stack di sviluppo con hot reload          |
| `npm run compose:down`| Ferma lo stack                                     |
| `npm run check:i18n`  | Verifica la parità delle chiavi IT/EN              |
| `npm run smoke`       | Smoke test di un'API deployata                     |
| `npm audit --omit=dev` | Controlla le vulnerabilità delle dipendenze runtime |

### Versione e deploy web

`/api/version` espone pubblicamente solo `app` e `version`; commit, `builtAt` ed
`environment` restano in `/health` per il monitoraggio interno. La versione è mostrata
anche nel footer dell'app. Per una build tracciabile:

```powershell
$env:APP_VERSION = "0.1.0"
$env:GIT_COMMIT = (git rev-parse --short HEAD)
npm run build:web
```

Il deploy del frontend sul Radxa usa lo script:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\deploy.ps1
```

Lo script chiede la password SSH a runtime, senza salvarla. Usa di default
`radxa@192.168.1.147` e il progetto `/mnt/hdd/services.docker/glicemate.it`: compila la
dist (con versione e commit), la copia via `pscp`/`scp`, aggiorna il checkout remoto con
`git pull --ff-only`, compila le immagini con `GIT_COMMIT`/`APP_VERSION`, esegue
`docker compose down` + `docker compose up -d --no-build` e verifica che
`/api/version` esponga il commit e la versione attesi.

```powershell
# verifica solo i comandi, senza copiare/riavviare
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 -DryRun

# copia solo i file già compilati, senza toccare i container
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 -SkipBuild -NoRestart

# usa un host/percorso diverso
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 `
  -RemoteHost 192.168.1.147 -RemoteUser radxa `
  -RemoteProjectPath /mnt/hdd/services.docker/glicemate.it `
  -RemotePath /mnt/hdd/services.docker/glicemate.it/apps/web/dist
```

Se hai configurato una chiave SSH e non vuoi il prompt, usa `-Password` solo per
automazioni fidate. La password passata a `plink`/`pscp` è visibile temporaneamente nei
processi locali: una chiave SSH è preferibile.

Dopo il deploy, verifica l'API e le route caregiver:

```powershell
npm run smoke -- https://glicemate.it
```

La CI GitHub Actions esegue typecheck, test unitari API, parità i18n, audit delle dipendenze
runtime, build API e build web su ogni push e pull request.

---

## Dashboard admin

L’admin è un container separato con dominio dedicato, protetto da **Cloudflare Access**
(Zero Trust). Serve un token interno di almeno 32 caratteri:

```env
ADMIN_API_TOKEN=<openssl rand -hex 32>
ADMIN_HTTP_PORT=8449
```

`admin` serve `apps/admin` e inoltra `/api/admin/*` all’API aggiungendo l’header
`X-Admin-Token`; il token non arriva mai al browser. La pagina mostra solo dati account,
ruolo, stato, attività, conteggi e condivisioni: niente password, token, IP o valori
glicemici. Il dominio admin va protetto da Cloudflare Access e il token va tenuto segreto.
Dall’admin si può sospendere un account (con motivo, revocando le sessioni) o eliminarlo
dopo aver confermato l’email esatta; le azioni sono in `audit_logs`.

L’admin usa una CSP stretta (`script-src 'self'`). Se Cloudflare inietta script inline
(Rocket Loader, Email Address Obfuscation, Web Analytics), vanno disattivati per il
dominio admin: altrimenti il browser li blocca. Dopo un aggiornamento dell’admin fai un
hard refresh o invalida la cache Cloudflare; gli asset hanno un parametro `?v=` e
`Cache-Control: no-store`.

---

## Sicurezza e privacy

- Sessioni **server-side** (solo l'hash del token e' salvato nel database).
- Cookie `httpOnly` + `secure` + `SameSite`, **CSRF** double-submit.
- **Rate limiting**, **lockout progressivo** sui tentativi di login, **2FA TOTP** con
  codice di recupero.
- Credenziali di terze parti cifrate a riposo con **AES-256-GCM**.
- Password con **Argon2id**; **audit log** e **registro dei consensi**.
- Intestazioni di sicurezza tramite Helmet (CSP in produzione) e Caddy.
- **Audit delle dipendenze runtime in CI** (`npm audit --omit=dev --audit-level=high`);
  gli advisory residui riguardano solo tooling di sviluppo e sono tracciati in
  [SECURITY.md](./SECURITY.md).
- **Riaccettazione legale**: quando cambiano `TERMS_VERSION` o `PRIVACY_VERSION`, l'utente
  deve accettare le nuove versioni prima di continuare; il blocco è applicato sia
  nell'interfaccia sia lato API.
- **Segnalazioni di sicurezza**: form pubblico su <https://glicemate.it/security/report>
  (salvataggio nel database, retention 12 mesi, rate limit).
- **Collegamento Gluroo modificabile** da Impostazioni, con credenziali mai mostrate e
  mantenute se i campi restano vuoti.
- **Account inattivi**: dopo 90 giorni vengono sospese sync e notifiche; a 18 mesi parte
  l’avviso e a 24 mesi l’account viene cancellato. La policy è disabilitata di default
  finché privacy/termini non sono approvati; la migrazione `0013` imposta una baseline
  `last_seen_at` per gli account esistenti.

---

## Interfaccia

- **Design system** con token CSS (tema chiaro/scuro), superfici, tipografia di sistema e
  componenti riusabili. Verde, ambra e rosso restano riservati allo stato glicemico.
- **Layout prodotto**: sidebar su desktop, header compatto e bottom nav su mobile; landing e
  pagine di accesso con pannello di marca.
- **Dashboard** con grafico glicemico **SVG nativo** (fasce target, hover, eventi di
  insulina/carboidrati) e statistiche CGM calcolate nel browser: media, tempo nel target,
  variabilità e GMI stimata.
- **Giornata** unificata con navigazione per data, eventi, dispositivi e qualità del dato;
  **Report** con profilo medio (AGP) 7/14/30 giorni, export CSV e stampa/PDF; **Guida**
  educativa su grafico, metriche e limiti, con il collegamento FreeStyle Libre tramite
  LibreLinkUp e Gluroo Global Connect.
- **Sicurezza account** con cambio password e 2FA TOTP (codici di recupero), più pagine
  pubbliche su sicurezza e accessibilità.
- **Account visualizzatore (caregiver)**: dal link d'invito si crea un account con email
  bloccata e password, si accede a un elenco delle persone che condividono i dati e si
  visualizzano in sola lettura, senza poter inserire eventi o dispositivi.
- **Nessuna libreria di charting** né risorsa esterna; le anteprime sono dati dimostrativi
  etichettati come esempio.

Dettagli tecnici e mappatura dei file in [ARCHITECTURE.md](ARCHITECTURE.md), Appendice A.

---

## Internazionalizzazione

Le lingue supportate sono definite da `APP_LOCALES` (default `it,en`). L'API risponde
sempre con **codici di errore stabili**: la traduzione avviene nel frontend, sotto il
namespace `errors`.

---

## Licenza

Progetto privato - licenza `UNLICENSED`. Tutti i diritti riservati.
