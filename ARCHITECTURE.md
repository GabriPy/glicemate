# Architettura di Glicemate

Documento tecnico di riferimento per chi redige **Informativa privacy** e **Termini di
servizio**, per l'amministratore di sistema e per chiunque debba comprendere *come* e
*dove* vengono trattati i dati.

Glicemate tratta **dati relativi alla salute** (categoria particolare ai sensi dell'art. 9
GDPR): questo documento descrive con precisione quali dati sono raccolti, dove risiedono,
per quanto tempo, con chi possono essere condivisi e quali misure tecniche li proteggono.

> **Avvertenza medica.** Glicemate **non è un dispositivo medico**, non fornisce consigli
> terapeutici o di dosaggio e non sostituisce gli allarmi del sensore. I dati hanno finalità
> informative e non sostituiscono il parere di un professionista sanitario.

---

## 1. Visione d'insieme

Glicemate è una **web app pubblica multi-utente** (PWA installabile) per il monitoraggio
personale della glicemia. Funzioni principali:

1. Lettura delle glicemie dal provider **Gluroo** (compatibile Nightscout) e cache locale.
2. Registrazione manuale di **insulina**, **carboidrati** e **note**.
3. Storico dei **dispositivi** (sensori e penne di insulina) con scadenze.
4. **Notifiche** push web ed email quando la glicemia esce dalle fasce configurate.
5. **Condivisione in sola lettura** dei propri dati con un caregiver.
6. **Esportazione** completa dei propri dati (portabilità) e **cancellazione account**
   (diritto all'oblio).
7. **Dashboard con grafico glicemico interattivo** (fasce target, eventi sovrapposti) e
   statistiche CGM calcolate nel browser (media, tempo nel target, variabilità, GMI
   stimata). Vedi **Appendice A**.

### Componenti

| Componente     | Tecnologia                          | Ruolo                                                    |
| -------------- | ----------------------------------- | -------------------------------------------------------- |
| `apps/web`     | Vue 3 + Vite 6 + Tailwind + PWA     | SPA/PWA statica con design system proprio; parla solo con `/api`; build Vite separata |
| `apps/api`     | Node.js 22 + Fastify 5 + Drizzle    | API REST, autenticazione, logica applicativa, scheduler  |
| `glicemate-db` | PostgreSQL 16                       | Unica persistenza: tutti i dati applicativi              |
| `web` (Caddy)  | Caddy 2                             | Reverse proxy + HTTPS + serving statico da `apps/web/dist` (solo prod) |
| `backup`       | pg_dump + retention                 | Dump periodico del database                              |

Tutto è orchestrato con **Docker Compose**: profilo `dev` (hot reload, senza Caddy, con un
mock di Gluroo) e profilo `prod` (Caddy con HTTPS automatico).

### Principi trasversali

- **Privacy e sicurezza by design** (dati sanitari, GDPR art. 9).
- **Tutto dockerizzato**: nessun servizio gestito fuori dalla propria infrastruttura.
- **Nessuna risorsa esterna a runtime**, tranne: **provider glicemico (Gluroo)** dell'utente,
  **server SMTP** scelto dall'operatore, il **servizio di Web Push del produttore del
  browser** (Google/Apple/Mozilla, non scelto dall'operatore — vedi §5) e lo **script di
  analytics self-hosted Umami** (`analytics.ghibiri.it`), servito dalla propria infrastruttura.
- **i18n it/en fin dall'inizio**.
- Timestamp sempre in **UTC**; glicemia canonica sempre in **mg/dL**.

---

## 2. Flusso dei dati (data flow)

```
                  ┌─────────────────────────┐
   Browser  ───►  │  Caddy / Vite (web)      │  statici + /api proxy
   (utente)       └───────────┬─────────────┘
                             │  HTTPS, cookie httpOnly + CSRF header
                             ▼
                  ┌─────────────────────────┐
                  │  API Fastify (/api/*)    │
                  │  sessioni, RBAC, audit   │
                  └───┬───────────┬──────────┘
                      │           │
        (outbound)    │           │   SQL (postgres.js)
                      ▼           ▼
        ┌──────────────┐   ┌──────────────────┐
        │ Gluroo /      │   │ PostgreSQL 16    │
        │ SMTP / Push   │   │ (unico storage)  │
        └──────────────┘   └──────────────────┘
```

**Scheduler in-process.** All'avvio l'API avvia due job periodici con `setInterval`
(nessun broker esterno):

- **Sync Gluroo** ogni `GLUROO_SYNC_INTERVAL_MINUTES` (default 2): scarica le letture
  recenti (fino a 288, ~24h a 5 min) per ogni account abilitato e le salva in cache
  (`glucose_readings`, dedup su `userId + measuredAt`).
- **Valutazione avvisi** ogni `ALERT_CHECK_INTERVAL_MINUTES` (default 5): confronta le
  ultime letture con le fasce dell'utente e, se necessario, invia push/email rispettando
  cooldown, fascia di silenzio e **snooze** temporaneo. Ogni tentativo viene registrato in
  `alert_logs` (canale, esito, timestamp) e mostrato in Impostazioni senza dati sanitari.

Il frontend **non** ha connessioni real-time persistenti: recupera lo stato via REST e
riceve gli aggiornamenti "spinti" tramite il **Service Worker** (Web Push).

---

## 3. Modello dei dati (PostgreSQL)

Tutte le tabelle usano UUID come chiave primaria e timestamp con fuso orario (UTC). Le
relazioni verso `users` sono `ON DELETE CASCADE`: la cancellazione dell'utente rimuove
automaticamente tutti i dati collegati.

### 3.1 Identità e accesso

| Tabella                      | Contenuto                                                        | Note                                        |
| ---------------------------- | --------------------------------------------------------------- | ------------------------------------------- |
| `users`                      | email, username, `password_hash` (Argon2id), displayName, **role** (`owner`/`caregiver`), locale, timezone, stato verifica email, contatori lockout, flag/secret 2FA (cifrato), `age_confirmed`, `deleted_at` | **Nessun dato sanitario qui** |
| `sessions`                   | sessioni server-side: **solo hash SHA-256** del token, userAgent, IP, scadenze e revoca | Il token in chiaro vive solo nel cookie     |
| `user_settings`              | locale, timezone, unità, tema, **fasce glicemiche** (mg/dL), preferenze notifiche (push/email, cooldown, fascia di silenzio) | 1:1 con utente |
| `consent_records`            | registro consensi con **versione**, data e IP                    | Prova di quale versione è stata accettata   |
| `email_verification_tokens`  | token monouso verifica email (**solo hash**)                      | TTL 24h                                     |
| `password_reset_tokens`      | token monouso reset password (**solo hash**)                     | TTL 60 min                                  |
| `recovery_codes`             | codici di recupero 2FA (**solo hash**)                           | 10 codici monouso                           |

### 3.2 Dati sanitari e del provider

| Tabella              | Contenuto                                                              | Natura |
| -------------------- | --------------------------------------------------------------------- | ------ |
| `gluroo_accounts`    | baseUrl del provider + **credenziali cifrate AES-256-GCM**, stato ultimo sync | Dato personale + segreto |
| `glucose_readings`   | valore in **mg/dL**, trend, `measured_at`                             | **Dato sanitario** (valore numerico in chiaro: serve a query/statistiche, vedi §4.3) |
| `insulin_doses`      | unità, tipo (bolus/basale/correzione/altro), nota, `taken_at`         | **Dato sanitario** (nota libera **cifrata** `gmenc`) |
| `carb_entries`       | grammi, nota, `taken_at`                                              | **Dato sanitario** (nota libera **cifrata** `gmenc`) |
| `notes`              | testo libero (può contenere informazioni sulla salute)                | **Dato sanitario** (testo libero **cifrato** `gmenc`) |
| `devices`            | tipo (sensore/penna), etichetta, data inizio, durata, fine, nota      | Dato su dispositivi medici personali (nota libera **cifrata** `gmenc`) |

### 3.3 Notifiche, condivisione e audit

| Tabella              | Contenuto                                                              | Natura |
| -------------------- | --------------------------------------------------------------------- | ------ |
| `push_subscriptions` | endpoint push, chiavi `p256dh`/`auth` (per cifrare il payload), userAgent | Identificativo dispositivo |
| `caregiver_shares`   | proprietario, caregiver collegato, email invitata, **hash del token d'invito**, stato (pending/accepted/revoked), scadenza | Consenso alla condivisione |
| `audit_logs`         | azioni rilevanti (login, accessi condivisi, modifiche consensi...): attore, azione, risorsa, IP, userAgent, metadati | **Mai dati sanitari né segreti** |

### 3.4 Unità e fusi orari

- La glicemia è immagazzinata **esclusivamente in mg/dL** (unità canonica). La conversione
  in mmol/L avviene solo nel frontend.
- Tutte le date sono `timestamp with time zone` e gestite in UTC; la timezone dell'utente
  (default `Europe/Rome`) serve unicamente alla visualizzazione e alla fascia di silenzio.

---

## 4. Sicurezza

### 4.1 Password e sessioni

- Password con hash **Argon2id** e verifica della robustezza (lunghezza, lettere, numeri,
  blacklist di password comuni).
- **Sessioni server-side**: nel DB è salvato solo l'hash SHA-256 del token. Scadenza
  assoluta (`SESSION_TTL_DAYS`, default 30) e per inattività (`SESSION_IDLE_HOURS`,
  default 72h, sliding).
- Cookie di sessione `httpOnly` + `secure` (in produzione) + `SameSite=Lax`.
- **Lockout progressivo** sul login: dopo `LOGIN_MAX_ATTEMPTS` (5) il blocco cresce in modo
  esponenziale a partire da 5 minuti.
- **2FA TOTP** opzionale (otplib) con 10 codici di recupero monouso; il segreto TOTP è
  cifrato a riposo.
- Il reset password revoca automaticamente **tutte** le sessioni attive.

### 4.2 Protezione delle richieste

- **CSRF double-submit cookie**: cookie leggibile da JS + header `X-CSRF-Token`, confronto
  timing-safe; obbligatorio per i metodi non sicuri.
- **Rate limiting** globale (300 req/min) con limiti più stretti sulle rotte sensibili
  (registrazione, login, reset, invio email).
- **CORS** ristretto all'origine configurata, con credenziali.
- **Helmet** (in produzione: CSP restrittiva, HSTS, Referrer-Policy `no-referrer`).
- **Caddy** aggiunge header di sicurezza, `Permissions-Policy` restrittiva e cache corretta.
- Body limit a 1 MB; logging con **redazione** di cookie e header Authorization.
- Validazione di tutti gli input con **Zod**; l'API risponde **solo con codici di errore
  stabili** (nessun messaggio sensibile).

### 4.3 Cifratura e segreti

- **AES-256-GCM** per i segreti a riposo (credenziali Gluroo: token Bearer e valore
  dell'header `api-secret`; segreto TOTP). Il formato include un byte di versione per
  consentire rotazioni future
  ([crypto.ts](file:///c:/Users/02/Desktop/glicemate/apps/api/src/lib/crypto.ts)).
- La chiave (`ENCRYPTION_KEY`) **non è mai nel database**: vive in variabile d'ambiente.
- Token monouso (verifica email, reset, inviti) salvati **solo come hash**.

#### Cifratura applicativa dei campi sanitari liberi

Alcuni campi testuali a contenuto sanitario sono **cifrati a livello applicativo** prima di
essere scritti nel database, con una **busta versionata** gestita da
[field-crypto.ts](file:///c:/Users/02/Desktop/glicemate/apps/api/src/lib/field-crypto.ts):

- **Formato**: `gmenc:v<versione>:<base64([IV 12B][authTag 16B][ciphertext])>`, AES-256-GCM.
- **Campi cifrati**: `insulin_doses.note`, `carb_entries.note`, `notes.text`,
  `devices.note` (descrizioni libere).
- **Chiavi**: `DATA_ENCRYPTION_KEY` (se assente, fallback a `ENCRYPTION_KEY`),
  `DATA_ENCRYPTION_KEY_VERSION` (default 1) e `DATA_ENCRYPTION_KEY_PREVIOUS` (solo durante
  una rotazione). La chiave sta **fuori dal database**, in variabile d'ambiente / secret.
- **Rotazione**: si genera una nuova chiave, si imposta `..._VERSION` +1 e
  `..._PREVIOUS` con la vecchia; le righe storiche restano decifrabili finché la chiave
  precedente è presente. **Non esiste ancora** una migrazione automatica che riscriva i
  valori nella versione corrente: la ri-cifratura va pianificata prima di rimuovere la
  chiave precedente.
- **Retrocompatibilità**: i valori **senza** prefisso `gmenc:` sono trattati come testo in
  chiaro (passthrough), quindi l'attivazione non rompe i dati pre-esistenti.
- **Conseguenze sulle funzionalità**:
  - *Query e filtri*: nessuna query filtra per nota/testo, quindi non si perde nulla. I
    **valori clinici numerici** (valore glicemico, unità di insulina, grammi di carboidrati)
    restano **in chiaro**: servono a query per intervallo, statistiche e AGP.
  - *Statistiche e ricerca*: non c'è full-text sui campi cifrati (limite accettato).
  - *Export GDPR*: l'export decifra in memoria, quindi il JSON consegnato all'utente è in
    chiaro (corretto: è il suo dato).
  - *Backup e ripristino*: il dump contiene i **ciphertext**; dopo un restore serve la
    stessa chiave per leggerli. Il file di backup è **a sua volta cifrato** (vedi §6), con
    una chiave **separata** (`BACKUP_ENCRYPTION_KEY`).

> **Limite dichiarabile.** Non essendo cifrati i valori numerici, l'informativa deve
> descrivere i dati sanitari complessivamente come protetti da **controllo degli accessi,
> cifratura in transito (TLS), cifratura dei campi testuali liberi, hash dei token e
> cifratura dei backup**, **non** come "interamente cifrati a riposo". La cifratura
> integrale a riposo richiede anche la **cifratura del volume/disco** del database a
> livello di infrastruttura.


### 4.4 Autorizzazione

- Ogni rotta sui dati personali richiede autenticazione e filtra sempre per `user_id`.
- **Ruolo owner applicato lato server** (`requireOwner`) su letture grezze, eventi,
  dispositivi, consenso sanitario, inviti e revoche: il caregiver non può usare queste API
  nemmeno chiamandole direttamente. Il frontend aggiunge il redirect `ownerOnly` solo come
  ulteriore livello UX.
- La condivisione caregiver è **in sola lettura**: `GET /api/sharing/view/:ownerId`
  verifica un record `caregiver_shares` accettato e non revocato/scaduto. La **revoca ha
  effetto immediato** (lo stato `revoked` è verificato a ogni richiesta). Il caregiver può
  anche **lasciare** una condivisione.
- **Sessioni attive**: `GET /api/auth/sessions` elenca dispositivo, IP e ultimo utilizzo;
  l'utente può revocare una singola sessione o tutte le altre.
- **Audit log** traccia le azioni sensibili (login, accessi condivisi, esportazioni,
  cancellazione account) senza mai registrare dati sanitari. Il proprietario vede gli
  ultimi accessi caregiver in Impostazioni (`GET /api/sharing/access-log`).
- **Le autorizzazioni sono verificate nel backend**, non solo nel frontend: l'isolamento
  tra utenti, l'accesso caregiver e la cancellazione a cascata sono coperti da test di
  integrazione su PostgreSQL reale
  ([access-control.test.ts](file:///c:/Users/02/Desktop/glicemate/apps/api/tests/integration/access-control.test.ts)).
- **Rate limiting** sulle rotte sensibili (registrazione, login, reset, cambio password,
  cancellazione account, connessione/sync Gluroo, invito caregiver, notifica di prova) in
  aggiunta al limite globale.
- **Nessun endpoint amministrativo**: l'API non espone rotte con privilegi elevati
  accessibili agli utenti normali.
- Le **credenziali Gluroo** sono cifrate a riposo e **mai scritte nei log** (token Bearer
  e header `api-secret`; assenza di logging dei segreti nei flussi Gluroo).

### 4.5 Dipendenze e supply chain

- Versioni allineate: **Drizzle ORM 0.45**, **Drizzle Kit 0.31**, **Zod 4.6**,
  **Nodemailer 10**, **Vitest 5**, **vue-tsc 3**; il lockfile è committato e il deploy
  usa `npm ci`.
- La CI esegue `npm audit --omit=dev --audit-level=high`: le vulnerabilità high/critical
  nelle dipendenze di **runtime** bloccano la pipeline.
- Restano advisory **moderate** solo nel tooling di sviluppo (`drizzle-kit` e la toolchain
  PWA `workbox-build`/`glob`/`minimatch`); non sono inclusi nell'immagine API di produzione
  e non espongono rotte applicative. Sono tracciati in [SECURITY.md](./SECURITY.md).
- Gli upgrade major sono commit dedicati con typecheck, test, build e smoke test.

### 4.6 Superfici esterne e segnalazioni

- **SSRF**: `baseUrl` del provider glicemico è validato in produzione con
  `assertPublicProviderUrl` (solo HTTPS, niente credenziali nell’URL, blocco di
  localhost/IP privati/link-local/ULA, risoluzione DNS controllata e `redirect: 'error'`).
  I provider self-hosted su rete locale non sono raggiungibili dal server: è un trade-off
  esplicito di sicurezza.
- **Modifica del collegamento**: l'owner può aggiornare URL e credenziali da
  `Impostazioni → Collegamento Gluroo` o dalla Dashboard. I segreti non vengono mai
  restituiti al client; se i campi sono vuoti il backend conserva quelli esistenti. Se
  cambia l'host, le vecchie credenziali non vengono inviate al nuovo host: l'utente deve
  inserirne di nuove (`GLUROO_CREDENTIALS_REQUIRED`).
- **2FA**: setup richiede la password; se è già attivo viene rifiutato; il confirm revoca
  le altre sessioni; i codici TOTP errati incrementano il lockout; la disattivazione
  richiede password + TOTP/recovery.
- **Fingerprinting**: `/api/version` espone solo app e versione; commit/build restano in
  `/health` per il monitoraggio interno. Il deploy inietta `BUILD_TIME`.
- **Segnalazioni di sicurezza**: form pubblico `/security/report` → `POST /api/security/report`
  (rate limit 3/ora), salvato in `security_reports` con retention 12 mesi e notifica
  opzionale a `SECURITY_REPORT_EMAIL`. `/security` e `/.well-known/security.txt` puntano al
  form, non a GitHub.
- **Header**: Caddy applica CSP, HSTS, X-Frame-Options, Referrer-Policy e Permissions-Policy
  al frontend; Helmet li applica all’API. Il tema pre-paint è in `public/theme-init.js` per
  evitare `unsafe-inline` negli script.
- **Account inattivi**: `last_seen_at` (throttle 24h) e `last_caregiver_access_at`
  determinano l’attività; l’accesso del caregiver conta per l’owner. A 90 giorni sync e
  notifiche si fermano, a 18 mesi parte il primo avviso, a 24 mesi l’account viene
  cancellato. La policy è **disabilitata di default** (`INACTIVE_ACCOUNT_RETENTION_ENABLED`)
  finché privacy/termini non sono approvati. La migrazione `0013` imposta una baseline
  `last_seen_at=now()` per gli account esistenti, evitando cancellazioni immediate quando
  la policy verrà attivata.

---

## 5. Terze parti e trasferimenti

Glicemate gira sulla propria infrastruttura. I flussi verso l'esterno sono:

| Destinatario                | Dati inviati                                                   | Natura del rapporto |
| --------------------------- | ------------------------------------------------------------- | ------------------- |
| **Provider glicemico Gluroo** | credenziali del provider (in uscita, per leggere le glicemie) | **Servizio dell'utente**, non un responsabile del trattamento di Glicemate |
| **Abbott / LibreLinkUp** | dati glicemici letti da Gluroo su autorizzazione dell'utente | **Servizi terzi dell'utente**; Glicemate non vi accede direttamente e non riceve le credenziali Abbott |
| **Server SMTP** (scelto dall'operatore) | email transazionali (conferma, reset, inviti, avvisi) | Responsabile del trattamento (art. 28) |
| **Servizio Web Push del browser** | payload della notifica cifrato end-to-end per il dispositivo + endpoint | **Infrastruttura del produttore del browser**, non scelta dall'operatore |

**Web Push.** La consegna delle notifiche push avviene tramite l'infrastruttura push del
produttore del browser dell'utente (Google FCM per Chrome/Android, Apple per Safari/iOS,
Mozilla per Firefox, ecc.). L'operatore **non** sceglie né controlla questi fornitori e non
ha un accordo diretto con loro: sono possibili **trasferimenti extra-UE**, da dichiarare
nell'informativa. Il payload è cifrato end-to-end verso il dispositivo, ma il **contenuto
della notifica è visibile sul blocco schermo** del telefono.

**Contenuto di email e push (nessun dato sanitario).** Gli avvisi glicemici sono
**generici e localizzati**: comunicano solo che la glicemia è fuori range e invitano ad
aprire l'app, **senza alcun valore clinico** (né glicemia, né insulina, né carboidrati, né
note, né fascia). Il testo è prodotto da `glucoseAlertBody(locale)` per il push e da
`renderGlucoseAlert(locale, url)` per l'email
([templates.ts](file:///c:/Users/02/Desktop/glicemate/apps/api/src/services/email/templates.ts)).
Esempio: *"Glicemia fuori range. Apri Glicemate per maggiori informazioni."* Anche il
**tag push** è generico (`glucose-alert`), quindi il payload Web Push **non contiene dati
sanitari**. I dettagli (valore, fascia, ecc.) restano visibili **solo** dopo l'accesso
autenticato. Di conseguenza **non transitano dati sanitari** su SMTP né sui server push dei
browser, e nulla di clinico appare sul blocco schermo. Gli **oggetti e i corpi delle email**
e i **log del provider email** non riportano valori clinici.

**Gluroo — non affiliazione e catena Libre.** Gluroo è un servizio di terze parti **scelto dall'utente**, a cui l'utente autorizza Glicemate ad accedere tramite le proprie credenziali. Glicemate **non è affiliata a Gluroo**, non è responsabile della sua disponibilità né dei suoi dati. L'informativa deve includere una frase di non affiliazione e avvisare che il **token/credenziali concesse potrebbero avere più permessi della sola lettura**, raccomandando credenziali a privilegi minimi dove il provider le supporti.

Per **FreeStyle Libre** la catena è: app Libre → condivisione verso **LibreLinkUp** (app follower Abbott)
→ Gluroo legge da LibreLinkUp → **Gluroo Global Connect (GGC)** espone un endpoint
Nightscout-compatible → Glicemate legge da GGC. Glicemate **non contatta Abbott/LibreView** e
non raccoglie le credenziali Abbott/LibreLinkUp. GGC è documentato da Gluroo come
**sperimentale**, senza SLA e **non per uso medico**; il suo API secret è **read/write e
all-or-nothing** (non esistono token di sola lettura), va conservato cifrato e revocato
ricreando la connessione se esposto. Glicemate esegue solo `GET` verso GGC; il limite GGC è
di 5.000 richieste/giorno per account e la finestra recente è di circa 24 h (fino a 730
letture), quindi il sync ogni 2 minuti resta entro il budget ma non va moltiplicato con
client inutili. La guida utente e privacy/termini devono riportare questi limiti e la
non affiliazione con Abbott/FreeStyle/LibreLinkUp.

Non sono integrati tracker pubblicitari, CDN o font esterni.

**Umami (analytics self-hosted).** Le statistiche di utilizzo sono raccolte con **Umami**,
software di analisi **self-hosted** sull'infrastruttura del Titolare (`analytics.ghibiri.it`).
Lo script è caricato dal frontend statico ([index.html](file:///c:/Users/02/Desktop/glicemate/apps/web/index.html))
e non è bloccato dalla CSP: in produzione Helmet applica la CSP **solo alle risposte API**
(vedi §5.5), mentre il frontend è servito da **Caddy**, che non imposta CSP. Umami **non usa
cookie** e non raccoglie dati personali né valori clinici: sono registrate solo statistiche
aggregate e anonime (pagine viste, provenienza, tipo di dispositivo/browser). La base giuridica
è il **legittimo interesse** (art. 6.1.f GDPR) e non è richiesto un banner di consenso ai cookie.

---

## 6. Conservazione dei dati (retention)

### 6.1 Job periodico di pulizia

Un job schedulato in-process (nessun broker esterno) esegue periodicamente una passata
**idempotente** ([cleanup/index.ts](file:///c:/Users/02/Desktop/glicemate/apps/api/src/services/cleanup/index.ts)).
L'intervallo è configurabile con `CLEANUP_INTERVAL_MINUTES` (default 60). Il logging riporta
**solo conteggi tecnici**, mai dati sanitari, email o segreti.

| Operazione                          | Criterio                                                        | Configurazione                          |
| ----------------------------------- | --------------------------------------------------------------- | --------------------------------------- |
| Sessioni scadute/revocate           | `expiresAt < now` oppure `revokedAt` valorizzato                | — (TTL sessione)                        |
| Token verifica email                | `expiresAt < now` oppure consumato                              | TTL 24h                                 |
| Token reset password                | `expiresAt < now` oppure consumato                              | TTL 60 min                              |
| Account **mai verificati**          | `emailVerifiedAt IS NULL` e `createdAt` più vecchio di N giorni | `UNVERIFIED_ACCOUNT_RETENTION_DAYS` (7) |
| `audit_logs` datati                 | `createdAt` più vecchio di N giorni                             | `AUDIT_LOG_RETENTION_DAYS` (365 = 12 mesi) |
| Inviti caregiver scaduti            | `status = 'pending'` e `expiresAt < now`                        | — (TTL invito 7 giorni)                 |

**Guardia anti-cancellazione accidentale.** La rimozione degli account tocca **solo** quelli
con `emailVerifiedAt IS NULL`; **nessun account verificato** viene mai eliminato dal job.

### 6.2 Tabella di sintesi della retention

| Dato                                | Conservazione                                                         |
| ----------------------------------- | -------------------------------------------------------------------- |
| Dati account e sanitari             | finché l'account esiste; rimossi in cascata alla cancellazione account |
| Token monouso                       | fino a scadenza (24h / 60 min) o consumo, poi rimossi dal job         |
| Sessioni                            | fino a scadenza (30gg) o revoca, poi rimosse dal job                  |
| `audit_logs`                        | **12 mesi** (`AUDIT_LOG_RETENTION_DAYS`, default 365); `actor/target` → NULL se l'utente è cancellato |
| `alert_logs`                        | **90 giorni** (`ALERT_LOG_RETENTION_DAYS`); solo esito tecnico, nessun valore glicemico |
| Account verificati inattivi         | **90 giorni**: pausa sync/notifiche; **18 mesi**: avviso; **30 giorni prima di 24 mesi**: ultimo avviso; **24 mesi**: cancellazione (`INACTIVE_ACCOUNT_*`, disabilitata di default) |
| Account mai verificati              | **7 giorni** (`UNVERIFIED_ACCOUNT_RETENTION_DAYS`, default)           |
| Backup database                     | `BACKUP_RETENTION_DAYS` (default 30); dump `pg_dump` + gzip + **AES-256-GCM** (`.sql.gz.enc`) + checksum `.sha256` |
| Inviti caregiver                    | scadenza a 7 giorni; revocabili in qualsiasi momento                  |
| Segnalazioni di sicurezza           | **12 mesi** (`SECURITY_REPORT_RETENTION_DAYS`); solo dati del reporter, nessun dato sanitario |

**Cancellazione = hard delete.** `DELETE /api/auth/account` (con conferma password) revoca
tutte le sessioni e rimuove **fisicamente** l'utente; il `CASCADE` elimina letture, eventi,
dispositivi, notifiche, condivisioni e consensi. La colonna `users.deleted_at` **esiste ma
non è mai valorizzata** da nessun codice: è un flag soft-delete dormiente, **non** usato dal
flusso di cancellazione. Va rimosso o valorizzato con un senso preciso.

### 6.3 Backup cifrati e dati cancellati

Il backup (`docker/backup`, profilo `prod`) esegue **pg_dump → gzip → AES-256-GCM** in
streaming, producendo un file `.sql.gz.enc` più un checksum `.sha256`:

- La chiave arriva **solo** da `BACKUP_ENCRYPTION_KEY` (32 byte base64) oppure da una
  passphrase (`BACKUP_ENCRYPTION_PASSPHRASE` + `BACKUP_ENCRYPTION_SALT`, derivazione scrypt).
- La chiave **non è mai salvata insieme ai backup**.
- Il file temporaneo diventa definitivo (`rename`) **solo dopo** cifratura e verifica di
  integrità riuscite: un backup parziale **non** viene considerato valido.
- Retention configurabile (`BACKUP_RETENTION_DAYS`, default 30) per data di modifica.
- **Verifica periodica di ripristino** su un **database isolato** (`verify-restore.mjs`,
  ogni `BACKUP_RESTORE_CHECK_INTERVAL_HOURS`, default 168h): decifra l'ultimo backup, lo
  ripristina in un DB `{POSTGRES_DB}_restore_check`, controlla che lo schema e una query
  minima funzionino, poi elimina il DB di verifica.
- **Procedura di ripristino** documentata in `docker/backup/README` / `restore.mjs`
  (`node restore.mjs <file.sql.gz.enc> [database] [--yes]`, con dry-run senza `--yes`).

**Cosa succede ai dati di un account cancellato se si ripristina un backup precedente.**
Un backup è un'istantanea puntuale: ripristinando un dump **precedente** alla cancellazione,
l'utente cancellato e **tutti i suoi dati tornano presenti** nel database. Di conseguenza:
1. il ripristino va trattato come operazione amministrativa consapevole;
2. dopo un ripristino, le **richieste di cancellazione già evase** vanno **rieseguite**
   (l'operatore deve riconciliare i backup con la lista delle cancellazioni avvenute dopo
   l'istantanea);
3. l'informativa deve dichiarare che i backup conservano i dati **anche dopo** la
   cancellazione per l'intera finestra di retention (default 30 giorni).


---

## 7. Diritti dell'interessato (come sono realizzati)

| Diritto GDPR                     | Implementazione                                                    |
| -------------------------------- | ----------------------------------------------------------------- |
| Accesso / portabilità (art. 15,20) | `GET /api/export` scarica un **JSON schema v2** con account, impostazioni, consensi, letture paginate senza tetto di 10.000, eventi, dispositivi, condivisioni, sessioni, push, audit e storico avvisi (`alertHistory`). Il **Report** consente inoltre l'export CSV delle letture e la stampa/PDF del report derivato (generati nel browser) |
| Rettifica (art. 16)              | modifica di impostazioni, eventi, dispositivi dal frontend         |
| Cancellazione / oblio (art. 17)  | `DELETE /api/auth/account` con conferma password e cascata         |
| Limitazione / opposizione        | disattivazione notifiche, revoca delle condivisioni caregiver      |
| Consenso (art. 7)                | `consent_records` versionato (**Termini + Privacy + dati sanitari**) |
| Revoca consenso sanitario        | `DELETE /api/consent/health` (storico conservato)                  |
| Revoca condivisione              | `DELETE /api/sharing/outgoing/:id`                                 |

**Consenso esplicito ai dati sanitari (art. 9.2.a).** Oltre a età, Termini e Privacy, la
registrazione richiede una **spunta separata e distinta** (`acceptedHealth`) per il
trattamento dei dati relativi alla salute, gestita dal modulo
[consent](file:///c:/Users/02/Desktop/glicemate/apps/api/src/modules/consent/service.ts):

- **Gratuito e specifico**: è una casella dedicata, separata da Termini/Privacy; il testo è
  definito e versionato (`HEALTH_CONSENT_VERSION`, `2026-12-03`).
- **Informato**: il testo indica le categorie di dati trattati e le conseguenze della revoca.
- **Revocabile**: dalle Impostazioni (`DELETE /api/consent/health`) o riconcedibile
  (`POST /api/consent/health`), in qualsiasi momento.
- **Tracciato**: per ogni concessione/revoca si salvano **versione del testo, timestamp UTC,
  IP e `user_id`**; lo **storico** non viene mai cancellato dalla revoca (si valorizza
  `revokedAt`).
- **Effetti della revoca**: dopo la revoca **l'API blocca** nuove sincronizzazioni Gluroo e
  nuovi inserimenti di dati sanitari (insulina, carboidrati, note) restituendo
  `CONSENT_REQUIRED`. I **dati già raccolti non vengono cancellati automaticamente**: restano
  conservati salvo cancellazione dell'account (come dichiarato nell'Informativa privacy).
- **Rinnovo**: se il testo cambia versione, lo stato segnala `requiresRenewal` e l'utente è
  invitato a prestare un nuovo consenso.

**Riaccettazione di Termini e Privacy.** `GET /api/consent` restituisce anche lo stato
`legal`: confronta l'ultima accettazione di `terms` e `privacy` con `TERMS_VERSION` e
`PRIVACY_VERSION`. Se una delle due è superata, `requiresAcceptance` diventa `true` e il
componente `LegalReacceptModal`, montato in `AppLayout`, blocca l'interfaccia finché
l'utente non accetta con `POST /api/consent/legal`. L'accettazione crea nuove righe in
`consent_records` (versioni correnti + IP), viene tracciata in audit e non richiede il
consenso sanitario, che resta separato. Il controllo è anche **server-side**: un hook
`onRequest` blocca le altre API finché l'utente non ha accettato, con eccezione per
`/api/auth/*`, `GET /api/consent`, `POST /api/consent/legal`, `/health` e `/api/version`.
Di conseguenza **ogni futura modifica di `TERMS_VERSION` o `PRIVACY_VERSION` attiva
automaticamente la riaccettazione**.

> **Da verificare in sede legale.** La natura di servizio che tratta dati sanitari per sua
> stessa finalità rende delicato il requisito di "consenso libero": va confermato con il
> consulente se il consenso art. 9 sia la base corretta o se convenga un'altra base
> giuridica. I testi legali (Informativa privacy e Termini) sono pubblicati nel sito e
> versionati (vedi §11.2).

**Ambito della condivisione caregiver.** La condivisione è **tutto-o-niente**: il caregiver
autorizzato vede sempre fasce, ultima lettura, letture, timeline eventi e dispositivi
([getSharedOverview](file:///c:/Users/02/Desktop/glicemate/apps/api/src/modules/sharing/service.ts)).
Non è possibile scegliere l'ambito dei dati condivisi. Se si vuole granularità, va
implementata e poi dichiarata. La revoca è **immediata** (l'accesso è ricontrollato a ogni
richiesta) e coperta da test di integrazione.

**Export.** La portabilità GDPR resta **JSON schema v2** (`GET /api/export`), con letture
pagination fino a 2M righe, consensi, impostazioni, sessioni, push e audit; l'endpoint è
limitato a 3 richieste/ora. In più la pagina **Report** offre il **profilo medio (AGP)**,
le statistiche CGM e un **export CSV** delle letture, oltre alla stampa/PDF del report.
CSV e PDF sono **generati nel browser su richiesta**, non vengono conservati sul server e
hanno finalità informativa: non sostituiscono la valutazione clinica (cfr. Appendice A).


---

## 8. Internazionalizzazione

Le lingue supportate sono definite da `APP_LOCALES` (default `it,en`). L'API restituisce
**codici di errore stabili**; la traduzione avviene nel frontend sotto il namespace
`errors`. `APP_NAME` è l'unico punto di verità del brand e viene riusato da API, frontend,
email, notifiche push, manifest PWA e container.

---

## 9. Operatività e deploy

- **Migrazioni** Drizzle applicate automaticamente all'avvio dell'API, con retry se il
  database non è ancora pronto (`db:generate` esegue prima il type-check).
- **Healthcheck** `/health` (usato da Docker e dal reverse proxy).
- **Job di pulizia** in-process (vedi §6.1) avviato insieme all'API.
- **Backup** periodico `pg_dump → gzip → AES-256-GCM` (`.sql.gz.enc` + checksum `.sha256`)
  con retention configurabile (`BACKUP_RETENTION_DAYS`, default 30) e **verifica periodica
  di ripristino** su database isolato (vedi §6.3 e
  [docker/backup/README.md](file:///c:/Users/02/Desktop/glicemate/docker/backup/README.md)).
- **Produzione**: Caddy serve in sola lettura `apps/web/dist` (build Vite prodotta sulla
  workstation e copiata sul Radxa), termina HTTPS e inoltra `/api` all'API. Il container
  web usa l'immagine runtime Caddy senza installare dipendenze npm; l'API resta costruita
  dal Dockerfile sul server.
- Segreti obbligatori: `SESSION_SECRET`, `ENCRYPTION_KEY`, credenziali DB, SMTP e VAPID.
  Consigliati: `DATA_ENCRYPTION_KEY` (cifratura campi sanitari liberi, §4.3) e
  `BACKUP_ENCRYPTION_KEY` (cifratura backup, §6.3).

### 9.1 Email transazionali (Brevo)

L'invio email usa un **provider SMTP generico** (nodemailer, `SmtpEmailProvider`, vedi
[smtp.ts](file:///c:/Users/02/Desktop/glicemate/apps/api/src/services/email/smtp.ts)): nessun
codice specifico per provider, basta configurare le variabili `SMTP_*`. In produzione è
stato scelto **Brevo** (ex-Sendinblue) — servizio transazionale con **server in UE/Francia**
e piano gratuito, coerente con i requisiti di localizzazione dei dati sanitari.

Configurazione in `.env`:

```
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587          # STARTTLS; in alternativa 465 con SMTP_SECURE=true
SMTP_SECURE=false
SMTP_USER=<login account Brevo>
SMTP_PASS=<SMTP key>   # Brevo -> SMTP & API -> SMTP key
MAIL_FROM=no-reply@glicemate.it
MAIL_FROM_NAME=Glicemate
```

Autenticazione del dominio (record DNS da aggiungere su Cloudflare per `glicemate.it`,
forniti dal pannello Brevo):

- **SPF** (TXT), **DKIM** (record forniti), **DMARC** (TXT, iniziare con `p=none`).
- Verificare il mittente `glicemate.it` in Brevo: senza questi record le email finiscono
  in spam.

**Contenuto**: le email non contengono dati sanitari (cfr. §5). Brevo riceve solo l'indirizzo
del destinatario e testo generico con un link.

**GDPR**: Brevo opera come **responsabile del trattamento (art. 28)** → firmare il **DPA** e
registrarlo nel registro dei trattamenti (§10). Localizzazione dei server: UE.

---

### 9.2 Dashboard admin separata

L’admin è un container Caddy separato (`admin`, porta `ADMIN_HTTP_PORT`, default 8449) con
static files in `apps/admin`. Non è nella sidebar dell’app e va esposto su un dominio
dedicato protetto da **Cloudflare Access** (Zero Trust). Caddy admin inoltra
`/api/admin/*` all’API aggiungendo `X-Admin-Token`; il token non viene mai servito al
browser. L’API espone `GET /api/admin/users` solo con token valido, con ricerca, filtro
ruolo e paginazione. Non restituisce password, segreti TOTP, credenziali Gluroo, token di
sessione, IP o valori glicemici: solo dati account, stato, attività, conteggi e
condivisioni. Se `ADMIN_API_TOKEN` manca o non corrisponde, la risposta è `404`.

L’admin può **sospendere** un account (con motivo obbligatorio), revocando tutte le
sessioni e bloccando il login, oppure **eliminarlo definitivamente**: per l’eliminazione
deve essere confermata l’email esatta. Entrambe le azioni sono registrate in `audit_logs`
con `admin.user.suspended`, `admin.user.restored` o `admin.user.deleted`; l’identità
Cloudflare Access, se presente, è salvata nei metadata. Non ci sono dati sanitari né
valori glicemici nella dashboard.

La CSP admin è `script-src 'self'`: eventuali script inline iniettati da Cloudflare
(Rocket Loader, Email Address Obfuscation, Web Analytics) vanno disattivati sul dominio
admin, altrimenti vengono bloccati. Gli asset hanno `?v=` e `Cache-Control: no-store` per
evitare mismatch tra HTML e JS dopo un deploy.

---

## 10. Punti da rifinire per l'informativa

### 10.1 Dati del titolare e infrastruttura (da fornire)

- **Titolare del trattamento**: **Gabriele Pili**, persona fisica (Italia);
  **email di contatto privacy: `ghibiri@gmail.com`**. Dati riportati nei testi pubblicati.
- **Dove e in quale paese** è ospitato il servizio (es. server proprio / VPS / cloud). Per
  dati sanitari contano **sicurezza fisica, connettività e backup fuori sede** (un backup
  sullo stesso host non protegge da furto/guasto).
- **Provider SMTP: Brevo** (§9.1) — confermare la **localizzazione server** e l'**accordo
  art. 28**.
- **Contatto per i diritti degli utenti** e procedura di risposta (entro 1 mese).
- **Versione definitiva** di Termini e Privacy (costanti `TERMS_VERSION` / `PRIVACY_VERSION`).

### 10.2 Decisioni prese

- **Età minima: 16 anni.** Coerente con il default già presente nel codice (`APP_MIN_AGE=16`
  in API e frontend). L'informativa deve riportare la soglia e l'eventuale gestione di account
  per minori non prevista.
- **Hosting: server proprio (Radxa) in casa.** L'informativa dichiara l'ubicazione; restano
  raccomandati **backup fuori sede**, sicurezza fisica e continuità di connettività.
- **Retention `audit_logs`: 12 mesi.** **Implementata**: il job periodico di pulizia elimina
  le voci più vecchie di 12 mesi (`AUDIT_LOG_RETENTION_DAYS`, default 365 — vedi §6.1).

### 10.3 Da decidere ancora

- ~~Retention dell'email del caregiver invitato~~: **decisa a 7 giorni** se l'invito non
  viene accettato (allineata al TTL dei token di invito), come dichiarato nella Informativa.
- ~~Se e dopo quanto **cancellare gli account inattivi**~~: **deciso** con pausa a 90
  giorni, avviso a 18 mesi, ultimo avviso a 30 giorni dalla cancellazione e cancellazione a
  24 mesi (`INACTIVE_ACCOUNT_*`, disabilitata di default fino alla revisione legale).
- ~~Email di contatto privacy~~: **`ghibiri@gmail.com`**; risposta alle richieste entro 1 mese
  (prorogabile di 2 mesi in casi complessi), come dichiarato nella Informativa.

### 10.4 Adempimenti da non dimenticare

- **Base giuridica**: esecuzione del contratto (art. 6.1.b) per il servizio; **consenso
  esplicito** (art. 9.2.a) per i **dati sanitari**.
- **DPIA** (valutazione d'impatto): con dati sanitari su più utenti è molto probabile che sia
  dovuta (elenco del Garante dell'11 ottobre 2018). Considerarla necessaria e redigerla.
- **Registro dei trattamenti** (art. 30): con dati sanitari non occasionali **non** si applica
  l'esenzione per le piccole realtà.
- **Violazioni di dati (data breach)**: procedura scritta — notifica al Garante entro **72
  ore** e comunicazione agli utenti se il rischio è elevato.
- **Cookie**: solo cookie **tecnici** (sessione, CSRF) e preferenze locali; di norma niente
  banner, ma **elencarli nell'informativa**.

### 10.5 Stato dei gap tecnici (superati)

I gap tecnici individuati in fase di revisione sono **implementati e coperti da test**:
job periodico di pulizia (§6.1), consenso sanitario separato e revocabile (§7), notifiche
senza dati sensibili (§5), backup cifrati con verifica di ripristino (§6.3), cifratura
applicativa dei campi testuali liberi (§4.3) e controlli di accesso verificati nel backend
(§4.4). Le voci residue da chiudere **prima del lancio** sono elencate in §11.

---

## 11. Verifiche ancora necessarie prima del lancio pubblico

I gap tecnici principali sono chiusi e verificati; restano aperte le voci seguenti, da
risolvere **prima** di dichiarare il servizio pronto per la produzione.

### 11.1 Cifratura a riposo incompleta

- **Valori numerici in chiaro**: `glucose_readings.value`, `insulin_doses.units` e
  `carb_entries.grams` restano **non cifrati** per preservare query per intervallo,
  statistiche e AGP. La cifratura integrale a riposo richiede la **cifratura del
  volume/disco** del database (LUKS/dm-crypt o equivalente) a livello di infrastruttura:
  **da configurare sull'host** prima del lancio.
- **Nessuna ri-cifratura automatica**: ruotando `DATA_ENCRYPTION_KEY`, le righe storiche
  restano leggibili **solo** finché la chiave precedente è presente. Serve una **migrazione
  di ri-cifratura** pianificata prima di rimuovere la chiave vecchia.

### 11.2 Aspetti legali e organizzativi (non tecnici)

- **Titolare del trattamento**: ragione sociale, indirizzo ed email di contatto privacy
  (§10.1).
- **Testi legali definitivi**: Termini (`TERMS_VERSION`), Privacy (`PRIVACY_VERSION`) e
  **testo del consenso sanitario** (`HEALTH_CONSENT_VERSION`) pubblicati nel sito
  (versione `2026-12-03`), in italiano e inglese. Titolare: **Gabriele Pili**
  (persona fisica, Italia), contatto `ghibiri@gmail.com`; legge italiana con foro del
  consumatore. Da **verificare in sede legale** prima del lancio (§7).
- **Base giuridica dell'art. 9**: confermare col consulente che il **consenso esplicito**
  sia la base corretta per un servizio la cui finalità è proprio il trattamento di dati
  sanitari (§7).
- **DPIA** e **registro dei trattamenti** (art. 30): da redigere (§10.4).
- **DPO / contatto per i diritti** e procedura di risposta entro 1 mese (§10.3).
- **Provider SMTP**: scelto **Brevo** (§9.1); restano da confermare la **localizzazione del
  server** e l'**accordo art. 28** (§10.1, §5).

### 11.3 Operatività

- **Backup fuori sede**: un backup sullo stesso host non protegge da furto/guasto;
  pianificare una copia **off-site cifrata**.
- **Verifica di ripristino in produzione**: la procedura è implementata e testata in
  ambiente locale; va eseguita **almeno una volta sull'infrastruttura reale**.
- **`users.deleted_at`**: colonna **dormiente** (mai valorizzata). Va **rimossa** o le va
  attribuito un significato preciso, per evitare ambiguità nell'informativa.
- **Retention dell'email del caregiver invitato** (terza persona, se l'invito non viene
  accettato) e **account inattivi**: la prima è decisa (7 giorni); la seconda è implementata
  con pausa a 90 giorni, avvisi a 18 mesi e cancellazione a 24 mesi (default disabilitato).

### 11.4 Comportamenti ancora da riverificare

- **Granularità della condivisione caregiver**: oggi è **tutto-o-niente**; se serve
  selezionare l'ambito dei dati condivisi, va implementata e poi dichiarata (§7).
- **Assenza di dati clinici nelle notifiche**: ricontrollare che nessun valore compaia in
  **oggetti/corpi email**, **payload Web Push**, **preview del blocco schermo** e **log del
  provider email** su tutti i percorsi (avvisi glicemici e notifica di prova).
- **Rate limiting e isolamento**: ricontrollare le rotte aggiunte dopo l'ultima revisione.

> **Nota.** Una build o una suite di test superata **non** rende di per sé il servizio
> "pronto per la produzione": la messa in produzione richiede la chiusura delle voci
> legali/organizzative e la cifratura del volume del database.



---

## Appendice A — Frontend: design system e grafico glicemico

Questa appendice documenta le scelte grafiche e la visualizzazione dei dati introdotte
nella dashboard. Non cambia il modello dei dati descritto nei §3–§4: il grafico legge le
letture già presenti in `glucose_readings` e non introduce nuove categorie di dati.

### A.1 Direzione visiva e token

- **Stile**: "calm clinical" — fondo carta calda, inchiostro profondo, accento **cobalto**
  con un viola solo decorativo. I toni **verde, ambra e rosso** restano **riservati allo
  stato glicemico** (`--glucose-in-range`, `--glucose-low`, `--glucose-high`,
  `--glucose-very-low`, `--glucose-very-high`): non sono mai usati come colore di brand.
- **Tipografia**: stack di sistema senza font esterni (`--font-sans` per l'interfaccia,
  `--font-display`, serif di sistema, per i titoli editoriali delle pagine pubbliche).
- **Token**: definiti in [style.css](file:///c:/Users/02/Desktop/glicemate/apps/web/src/style.css)
  per tema chiaro e scuro e mappati in
  [tailwind.config.ts](file:///c:/Users/02/Desktop/glicemate/apps/web/tailwind.config.ts)
  con il pattern `hsl(var(--token) / <alpha-value>)`, così le varianti di opacità
  funzionano anche sui colori a tema.
- **Nessuna risorsa esterna**: niente font, icone o librerie di grafici da CDN; le icone
  sono `lucide-vue-next` già in dipendenza e i grafici sono SVG scritti in casa.

### A.2 Struttura e navigazione

| Layout | File | Uso |
| --- | --- | --- |
| `AppLayout` | [AppLayout.vue](file:///c:/Users/02/Desktop/glicemate/apps/web/src/layouts/AppLayout.vue) | area autenticata: sidebar fissa su desktop, header compatto e bottom nav su mobile |
| `PublicLayout` | [PublicLayout.vue](file:///c:/Users/02/Desktop/glicemate/apps/web/src/layouts/PublicLayout.vue) | landing e pagine pubbliche: header flottante, anchor, footer a colonne |
| `AuthLayout` | [AuthLayout.vue](file:///c:/Users/02/Desktop/glicemate/apps/web/src/layouts/AuthLayout.vue) | login/registrazione: pannello di marca a sinistra, form a destra |

La navigazione mobile usa una **bottom nav** che rispetta la safe area iOS
(`env(safe-area-inset-bottom)`): cinque voci per l'owner (Dashboard, Giornata, Registro,
Dispositivi, Impostazioni) e tre per l'account visualizzatore (Persone, Impostazioni,
Guida). Il router gestisce gli anchor con uno scroll offset per l'header sticky e applica
il ruolo dell'utente alle rotte (`ownerOnly`).

### A.3 Grafico glicemico

Il componente [GlucoseChart.vue](file:///c:/Users/02/Desktop/glicemate/apps/web/src/components/GlucoseChart.vue)
è un **SVG puro**, senza librerie di charting né richieste di rete aggiuntive:

- **Props**: `readings`, `ranges`, `unit`, `windowHours`, `height`, `events`,
  `variant` (`full` | `spark`), `interactive`.
- **Rendering**: bande cliniche colorate (target, bassa, alta, molto bassa/alta) e **linea
  colorata per fascia** — verde nel target, ambra fuori target, rossa per i valori molto
  fuori — con area a gradiente e **senza pallini** sulle singole letture. Il cambio di
  colore avviene esattamente sulla soglia, interpolando il punto di attraversamento. Gli
  eventi (insulina bolo, insulina basale, carboidrati, note) sono **bollini circolari con
  icona** in una lane sotto l'asse del tempo: il bolo usa una goccia piena nel blu
  primario, la basale una siringa su fondo blu tenue. Gli eventi entro **15 minuti** o che
  si sovrapporrebbero visivamente diventano un unico badge diviso a metà (es. cibo + bolo)
  con il dettaglio nel tooltip. Assi con etichette localizzate e tooltip al passaggio del
  puntatore.
- **Continuità**: se due letture distano più di **20 minuti** la linea viene interrotta,
  così un buco nei dati non viene interpolato in modo ingannevole.
- **Responsive**: `ResizeObserver` misura il contenitore e ridisegna le coordinate in pixel
  reali. La variante `spark` (nella card dell'ultima lettura) non mostra assi né bande e
  adatta la scala ai dati delle ultime 3 ore: è **etichettata "Ultime 3 ore"** per
  distinguerla dal grafico principale, che segue l'intervallo scelto (3/6/12/24h).
- **Accessibilità**: `role="img"` con `aria-label` che riporta il numero di letture,
  tooltip HTML con valore e orario, rispetto di `prefers-reduced-motion`.

### A.4 Statistiche CGM

Le statistiche sono calcolate **client-side** in
[glucoseStats.ts](file:///c:/Users/02/Desktop/glicemate/apps/web/src/lib/glucoseStats.ts)
sulle letture dell'intervallo selezionato:

- media, minimo e massimo;
- **TIR** (tempo nel target) e percentuali sotto/sopra, usando le fasce dell'utente
  (`user_settings.glucose_ranges`);
- **CV** (coefficiente di variazione, deviazione standard / media × 100);
- **GMI stimata** = `3.31 + 0.02392 × media mg/dL` (formula standard, indicata come stima).

I valori sono di supporto informativo, non vengono persistiti e non vengono inviati a
terze parti. La dashboard li presenta in quattro card (Media, Nel target, Variabilità, GMI
stimata) e in una barra a segmenti per la distribuzione.

### A.5 Dati, polling e anteprime

- La dashboard carica la finestra di **24 h** paginando `GET /api/glucose/readings` con
  `from`/`to` (2016 righe per pagina), così nessuna cadenza ad alta frequenza viene
  troncata; la stessa paginazione è usata dalla vista caregiver. Il grafico ridisegna al
  massimo ~600 punti con downsampling min/max, mentre statistiche ed export usano tutte le
  letture. La timeline eventi ha limite 100. Il polling è di **60 secondi** e avviene solo
  a provider connesso; un errore di sincronizzazione viene mostrato in dashboard.
- Le anteprime di landing, login e onboarding usano
  [demo.ts](file:///c:/Users/02/Desktop/glicemate/apps/web/src/lib/demo.ts), dati
  deterministici **etichettati "Esempio"**: non provengono dal sensore e non transitano
  dal backend.
- Nessun servizio di analytics aggiuntivo: resta valido quanto descritto al §5.

### A.6 i18n e file principali

- Nuovi namespace/chiavi: `chart.*`, `stats.*`, `landing.*`, `legal.*`,
  `dashboard.insightsTitle`, oltre ai plurali di `readingsCount`, `daysLeft` e
  `syncedCount` in `it.json` / `en.json`.
- File principali: `style.css`, `tailwind.config.ts`, `GlucoseChart.vue`,
  `glucoseStats.ts`, `lib/format.ts`, `lib/demo.ts`, i tre layout e le pagine
  `DashboardPage`, `EventsPage`, `DevicesPage`, `SettingsPage`, `LandingPage`,
  `CaregiverViewPage`.

> **Nota.** Il grafico e le statistiche **non** rendono Glicemate un dispositivo medico né
> sostituiscono gli allarmi del sensore: restano una visualizzazione informativa dei dati
> già raccolti (cfr. avvertenza in testa e §7).

### A.7 Giornata, Report e Guida

- **`/day` — Giornata**: vista unificata di una data con grafico dell'intera giornata
  (`domainStart`/`domainEnd` espliciti), eventi, dispositivi attivi e riepilogo. Carica
  letture e timeline con `from`/`to` sulla giornata locale, più dispositivi e impostazioni;
  il grafico usa la stessa logica delle fasce e degli eventi della dashboard. La card
  **Qualità del dato** calcola copertura, interruzioni e freschezza nel browser; le
  letture attese usano l'**intervallo tipico osservato** (mediana, 1–15 min), non un
  fisso di 5 minuti
  ([dataQuality.ts](file:///c:/Users/02/Desktop/glicemate/apps/web/src/lib/dataQuality.ts)).
- **`/report` — Report**: intervalli 7/14/30 giorni. Le letture sono recuperate a blocchi di
  6 giorni (limite API 2016 per richiesta) e deduplicate; il report mostra statistiche CGM,
  distribuzione del tempo nel target, tabella giornaliera e **profilo medio a percentili**
  (AGP) in [DailyProfileChart.vue](file:///c:/Users/02/Desktop/glicemate/apps/web/src/components/DailyProfileChart.vue).
  L'export CSV e la stampa/PDF sono generati nel browser.
- **`/guide` — Guida**: pagina educativa statica con grafico dimostrativo a giornata intera,
  spiegazione di TIR/CV/GMI/copertura/AGP, limiti dei dati, FAQ e contatti.

### A.8 Pagine di trasparenza

- **`/security`**: misure tecniche, fornitori, segnalazione vulnerabilità e buone pratiche.
- **`/accessibility`**: impegno WCAG 2.2 AA, misure adottate, limiti noti e canale di
  feedback.
- Entrambe sono statiche, non introducono nuovi trattamenti e sono collegate dai footer
  pubblico e applicativo.
- **Sicurezza account (Impostazioni)**: cambio password con revoca delle altre sessioni e
  2FA TOTP (setup, conferma, codici di recupero, disattivazione con password), tramite
  `/auth/change-password` e `/auth/2fa/*` (cfr. §4.1). La card **Sessioni attive** usa
  `/auth/sessions` per elencare e revocare i dispositivi.
- **Profilo**: nome visualizzato (`PATCH /auth/profile`) e cambio email in due passaggi
  (`POST /auth/change-email` + link di verifica al nuovo indirizzo, `users.pending_email`).
- **Primi passi**: `GET /settings/setup` calcola i tre passaggi (fasce personalizzate,
  caregiver invitato, dispositivo presente), il progresso e lo stato di chiusura persistito
  in `user_settings.setup_dismissed_at`. La card si nasconde quando è chiusa o completa;
  il pulsante in Impostazioni la riapre con `?setup=1`. L'onboarding completo resta per gli
  account non ancora collegati.
- **Registro rapido**: il composer può riprendere l'ultimo bolo/carboidrati con un tap
  (“Ripeti ultimo”), senza creare modelli persistiti.

### A.9 Dati derivati, stampa e modifiche legali

- Statistiche (media, TIR, CV, GMI, copertura) e profilo AGP sono **calcolati nel browser**
  sulle letture già presenti; non vengono persistiti e non vengono inviati altrove.
- CSV e PDF sono generati su richiesta dell'utente e scaricati localmente. Gli stili di
  stampa nascondono sidebar, header, footer e navigazione mobile
  (`print:hidden` in [AppLayout.vue](file:///c:/Users/02/Desktop/glicemate/apps/web/src/layouts/AppLayout.vue)).
- I testi di privacy e termini sono stati aggiornati il **4 dicembre 2026** per descrivere
  dati derivati, report, export CSV/PDF e natura informativa (cfr.
  [legal.ts](file:///c:/Users/02/Desktop/glicemate/apps/web/src/content/legal.ts)).


### A.10 Account visualizzatore (caregiver)

- Il link dell'email punta a `/caregiver/accept?token=...`; se non c'è una sessione il
  router reindirizza a `/caregiver/register?token=...` (layout auth dedicato). Chi ha già
  un account viene portato ad accettare l'invito con l'account esistente.
- La pagina di registrazione mostra l'email invitata in sola lettura, una password e una
  singola dichiarazione età + Termini/Privacy. `POST /auth/register-caregiver` valida il
  token, crea l'utente con `role = 'caregiver'`, marca l'email come verificata (l'invito
  prova il controllo dell'indirizzo), registra i consensi Termini/Privacy (non il consenso
  sanitario) e collega la condivisione. La migrazione `0007` aggiunge `users.role` con
  default `owner`.
- Dopo l'accettazione, `/caregiver` elenca le condivisioni ricevute
  (`GET /sharing/incoming`); ogni scheda apre `/caregiver/:ownerId` in sola lettura. La
  sidebar e la bottom nav mostrano solo Persone, Impostazioni e Guida; le rotte
  proprietario hanno `ownerOnly` e reindirizzano il caregiver alla sua home. In
  Impostazioni sono nascoste fasce, notifiche, condivisione e consenso, perché non
  riguardano il suo account.
- `GET /sharing/invite?token=...` espone solo i dati necessari alla pagina di invito
  (email invitata, nome dell'owner, scadenza, eventuale account esistente) e non richiede
  autenticazione: il token è il segreto.
