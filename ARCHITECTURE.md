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

### Componenti

| Componente     | Tecnologia                          | Ruolo                                                    |
| -------------- | ----------------------------------- | -------------------------------------------------------- |
| `apps/web`     | Vue 3 + Vite 6 + Tailwind + PWA     | SPA/PWA servita statica; parla solo con `/api`           |
| `apps/api`     | Node.js 22 + Fastify 5 + Drizzle    | API REST, autenticazione, logica applicativa, scheduler  |
| `glicemate-db` | PostgreSQL 16                       | Unica persistenza: tutti i dati applicativi              |
| `web` (Caddy)  | Caddy 2                             | Reverse proxy + HTTPS + serving statico (solo prod)      |
| `backup`       | pg_dump + retention                 | Dump periodico del database                              |

Tutto è orchestrato con **Docker Compose**: profilo `dev` (hot reload, senza Caddy, con un
mock di Gluroo) e profilo `prod` (Caddy con HTTPS automatico).

### Principi trasversali

- **Privacy e sicurezza by design** (dati sanitari, GDPR art. 9).
- **Tutto dockerizzato**: nessun servizio gestito fuori dalla propria infrastruttura.
- **Nessuna risorsa esterna a runtime**, tranne: **provider glicemico (Gluroo)** dell'utente,
  **server SMTP** scelto dall'operatore e il **servizio di Web Push del produttore del
  browser** (Google/Apple/Mozilla, non scelto dall'operatore — vedi §5).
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
  cooldown e fascia di silenzio.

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
| `users`                      | email, username, `password_hash` (Argon2id), displayName, locale, timezone, stato verifica email, contatori lockout, flag/secret 2FA (cifrato), `age_confirmed`, `deleted_at` | **Nessun dato sanitario qui** |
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
| `glucose_readings`   | valore in **mg/dL**, trend, `measured_at`                             | **Dato sanitario** |
| `insulin_doses`      | unità, tipo (bolus/basale/correzione/altro), nota, `taken_at`         | **Dato sanitario** |
| `carb_entries`       | grammi, nota, `taken_at`                                              | **Dato sanitario** |
| `notes`              | testo libero (può contenere informazioni sulla salute)                | **Dato sanitario** |
| `devices`            | tipo (sensore/penna), etichetta, data inizio, durata, fine, nota      | Dato su dispositivi medici personali |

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

- **AES-256-GCM** per i segreti a riposo (credenziali Gluroo, segreto TOTP). Il formato
  include un byte di versione per consentire rotazioni future.
- La chiave (`ENCRYPTION_KEY`) **non è mai nel database**: vive in variabile d'ambiente.
- Token monouso (verifica email, reset, inviti) salvati **solo come hash**.

> **Limite attuale (importante per l'informativa).** La cifratura applicativa copre **solo**
> credenziali Gluroo e segreto 2FA. I **dati sanitari** (glicemie, insulina, carboidrati,
> note) sono memorizzati **in chiaro** nelle rispettive colonne. Le password sono hash
> Argon2id; i token sono hash. Per poter scrivere "dati cifrati" nell'informativa serve:
> 1. **cifratura del volume/disco** del database sul server (a livello di infrastruttura);
> 2. valutare **cifratura a livello di colonna** per i campi liberi più sensibili (es. `notes`).
>
> Finché queste misure non sono attive, l'informativa deve descrivere i dati sanitari come
> protetti da **controllo degli accessi, cifratura in transito (TLS) e hash dei token**, non
> come cifrati a riposo.


### 4.4 Autorizzazione

- Ogni rotta sui dati personali richiede autenticazione e filtra sempre per `user_id`.
- La condivisione caregiver è **in sola lettura**: `GET /api/sharing/view/:ownerId`
  verifica un record `caregiver_shares` accettato e non revocato/scaduto.
- **Audit log** traccia le azioni sensibili (login, accessi condivisi, esportazioni,
  cancellazione account) senza mai registrare dati sanitari.

---

## 5. Terze parti e trasferimenti

Glicemate gira sulla propria infrastruttura. I flussi verso l'esterno sono:

| Destinatario                | Dati inviati                                                   | Natura del rapporto |
| --------------------------- | ------------------------------------------------------------- | ------------------- |
| **Provider glicemico Gluroo** | credenziali del provider (in uscita, per leggere le glicemie) | **Servizio dell'utente**, non un responsabile del trattamento di Glicemate |
| **Server SMTP** (scelto dall'operatore) | email transazionali (conferma, reset, inviti, avvisi) | Responsabile del trattamento (art. 28) |
| **Servizio Web Push del browser** | payload della notifica cifrato end-to-end per il dispositivo + endpoint | **Infrastruttura del produttore del browser**, non scelta dall'operatore |

**Web Push.** La consegna delle notifiche push avviene tramite l'infrastruttura push del
produttore del browser dell'utente (Google FCM per Chrome/Android, Apple per Safari/iOS,
Mozilla per Firefox, ecc.). L'operatore **non** sceglie né controlla questi fornitori e non
ha un accordo diretto con loro: sono possibili **trasferimenti extra-UE**, da dichiarare
nell'informativa. Il payload è cifrato end-to-end verso il dispositivo, ma il **contenuto
della notifica è visibile sul blocco schermo** del telefono.

**Contenuto di email e push (dato sanitario in chiaro).** Gli avvisi glicemici **includono
il valore** e la fascia (es. "146 mg/dL", "Glicemia alta") — vedi
`renderGlucoseAlert` e il body push in `dispatchGlucoseAlert`. Questo significa che un
**dato sanitario transita su SMTP, sui server push dei browser e appare sul blocco
schermo**. Mitigazione consigliata (da implementare e poi dichiarare): testi **generici**
("Glicemia fuori range, apri Glicemate") **senza valori**.

**Gluroo — non affiliazione.** Gluroo è un servizio di terze parti **scelto dall'utente**,
a cui l'utente autorizza Glicemate ad accedere tramite le proprie credenziali. Glicemate
**non è affiliata a Gluroo**, non è responsabile della sua disponibilità né dei suoi dati.
L'informativa deve includere una frase di non affiliazione e avvisare che il **token/credenziali
concesse potrebbero avere più permessi della sola lettura**, raccomandando credenziali a
privilegi minimi dove il provider le supporti.

Non sono integrati analytics, tracker, CDN o font esterni di default.

---

## 6. Conservazione dei dati (retention)

| Dato                                | Conservazione                                                         |
| ----------------------------------- | -------------------------------------------------------------------- |
| Dati account e sanitari             | finché l'account esiste; rimossi in cascata alla cancellazione account |
| Token monouso                       | fino a scadenza (24h / 60 min) o consumo                             |
| Sessioni                            | fino a scadenza (30gg) o revoca                                      |
| `audit_logs`                        | **nessuna retention automatica implementata** (vedi sotto); `actor/target` → NULL se l'utente è cancellato |
| Backup database                     | `BACKUP_RETENTION_DAYS` (default 30); dump `pg_dump` compresso (`.sql.gz`), **non cifrato** allo stato attuale |
| Inviti caregiver                    | scadenza a 7 giorni; revocabili in qualsiasi momento                 |

**Cancellazione = hard delete.** `DELETE /api/auth/account` (con conferma password) revoca
tutte le sessioni e rimuove **fisicamente** l'utente; il `CASCADE` elimina letture, eventi,
dispositivi, notifiche, condivisioni e consensi. La colonna `users.deleted_at` **esiste ma
non è mai valorizzata** da nessun codice: è un flag soft-delete dormiente, **non** usato dal
flusso di cancellazione. Va rimosso o valorizzato con un senso preciso.

**Backup e dati cancellati.** I backup conservano i dati **anche dopo** la cancellazione,
per tutta la finestra di retention (default 30 giorni). L'informativa deve dichiararlo, con
l'impegno a **non ripristinare** i dati di un utente cancellato e a **rieseguire la
cancellazione** dopo un eventuale restore.

**Gap di pulizia automatica.** Allo stato attuale **non esiste** alcun job che elimini token
e sessioni scaduti, account **mai verificati** o `audit_logs` vecchi. Gli `audit_logs`
contengono **IP e user agent** (dati personali) e cresceranno indefinitamente: serve definire
una **retention** (es. 12 mesi) e implementare un job di pulizia schedulato. Finché non è
fatto, l'informativa non può dichiarare tempi di conservazione per questi dati.


---

## 7. Diritti dell'interessato (come sono realizzati)

| Diritto GDPR                     | Implementazione                                                    |
| -------------------------------- | ----------------------------------------------------------------- |
| Accesso / portabilità (art. 15,20) | `GET /api/export` scarica un **JSON** (account, letture, eventi, dispositivi, condivisioni). **Non** sono previsti CSV/PDF/AGP |
| Rettifica (art. 16)              | modifica di impostazioni, eventi, dispositivi dal frontend         |
| Cancellazione / oblio (art. 17)  | `DELETE /api/auth/account` con conferma password e cascata         |
| Limitazione / opposizione        | disattivazione notifiche, revoca delle condivisioni caregiver      |
| Consenso (art. 7)                | `consent_records` versionato (**Termini + Privacy**) alla registrazione |
| Revoca condivisione              | `DELETE /api/sharing/outgoing/:id`                                 |

**Nota sui consensi.** `consent_records` copre **solo Termini e Privacy**. Alla
registrazione ci sono tre spunte (età, Termini, Privacy) ma **manca un consenso esplicito e
distinto per il trattamento dei dati sanitari** (art. 9.2.a), revocabile. Da aggiungere come
spunta separata.

**Ambito della condivisione caregiver.** La condivisione è **tutto-o-niente**: il caregiver
autorizzato vede sempre fasce, ultima lettura, letture, timeline eventi e dispositivi
([getSharedOverview](file:///c:/Users/02/Desktop/glicemate/apps/api/src/modules/sharing/service.ts)).
Non è possibile scegliere l'ambito dei dati condivisi. Se si vuole granularità, va
implementata e poi dichiarata.

**Export.** L'export è **solo in formato JSON**; le esportazioni CSV/PDF e i report AGP
(valutazione glicemica ambulatoriale) **non sono implementati** (l'AGP è descritto nella
roadmap come visualizzazione in dashboard, non come export).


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
- **Backup** periodico `pg_dump` con retention configurabile.
- **Produzione**: Caddy termina HTTPS (certificati automatici) e inoltra `/api` all'API.
- Segreti obbligatori: `SESSION_SECRET`, `ENCRYPTION_KEY`, credenziali DB, SMTP e VAPID.

---

## 10. Punti da rifinire per l'informativa

### 10.1 Dati del titolare e infrastruttura (da fornire)

- **Titolare del trattamento**: soggetto giuridico (persona fisica, ditta individuale,
  società), **ragione sociale, indirizzo, email di contatto privacy**.
- **Dove e in quale paese** è ospitato il servizio (es. server proprio / VPS / cloud). Per
  dati sanitari contano **sicurezza fisica, connettività e backup fuori sede** (un backup
  sullo stesso host non protegge da furto/guasto).
- **Provider SMTP** scelto, sua **localizzazione server** e **accordo art. 28**.
- **Contatto per i diritti degli utenti** e procedura di risposta (entro 1 mese).
- **Versione definitiva** di Termini e Privacy (costanti `TERMS_VERSION` / `PRIVACY_VERSION`).

### 10.2 Decisioni prese

- **Età minima: 16 anni.** Coerente con il default già presente nel codice (`APP_MIN_AGE=16`
  in API e frontend). L'informativa deve riportare la soglia e l'eventuale gestione di account
  per minori non prevista.
- **Hosting: server proprio (Radxa) in casa.** L'informativa dichiara l'ubicazione; restano
  raccomandati **backup fuori sede**, sicurezza fisica e continuità di connettività.
- **Retention `audit_logs`: 12 mesi.** Da **implementare**: serve un job schedulato che
  elimini le voci più vecchie di 12 mesi (oggi non esiste — vedi §6 e §10.5).

### 10.3 Da decidere ancora

- **Retention dell'email del caregiver invitato** (terza persona, che potrebbe non essere
  ancora utente): per quanto tempo conservarla se l'invito non viene accettato.
- Se e dopo quanto **cancellare gli account inattivi**.
- **Provider SMTP**, **email di contatto privacy** e **procedura di risposta** alle richieste
  degli interessati (entro 1 mese).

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

### 10.5 Gap tecnici che limitano quanto si può dichiarare

Tabella riassuntiva di ciò che **non è ancora** implementato e che quindi l'informativa non
può ancora affermare:

| Affermazione che NON si può fare oggi        | Motivo / azione necessaria                          |
| -------------------------------------------- | --------------------------------------------------- |
| "I dati sanitari sono cifrati"               | cifratura applicativa solo per credenziali/TOTP → serve cifratura volume + (opz.) colonna |
| "I backup sono cifrati"                      | `pg_dump | gzip`, nessuna cifratura                 |
| "Conserviamo l'audit log per N mesi"         | manca retention e job di pulizia                    |
| "Cancelliamo gli account non verificati"     | nessun job di pulizia                               |
| "Consenso separato per i dati sanitari"      | manca la spunta dedicata (art. 9.2.a)               |
| "Avvisi senza dati sensibili"                | email/push includono il valore glicemico            |

