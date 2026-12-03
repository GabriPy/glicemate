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
- **Nessuna risorsa esterna a runtime**, tranne: **provider glicemico (Gluroo)**, **server
  SMTP** e **servizio di Web Push** (scelti e configurati dall'operatore).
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

### 4.4 Autorizzazione

- Ogni rotta sui dati personali richiede autenticazione e filtra sempre per `user_id`.
- La condivisione caregiver è **in sola lettura**: `GET /api/sharing/view/:ownerId`
  verifica un record `caregiver_shares` accettato e non revocato/scaduto.
- **Audit log** traccia le azioni sensibili (login, accessi condivisi, esportazioni,
  cancellazione account) senza mai registrare dati sanitari.

---

## 5. Terze parti e trasferimenti

Glicemate è progettato per funzionare interamente sulla propria infrastruttura. L'unico
flusso verso l'esterno, e solo se configurato dall'operatore, è:

| Destinatario        | Dati inviati                                                   | Finalità                          |
| ------------------- | ------------------------------------------------------------- | --------------------------------- |
| **Provider Gluroo** | credenziali del provider (in uscita)                           | lettura delle glicemie dell'utente |
| **Server SMTP**     | email transazionali (conferma, reset, inviti caregiver, avvisi) | recapito delle comunicazioni      |
| **Servizio Web Push** | payload cifrato della notifica + endpoint                     | consegna delle notifiche push     |

Non sono integrati analytics, tracker, CDN o font esterni di default. L'informativa privacy
dovrà indicare il titolare, il server di posta e l'eventuale provider push effettivamente
scelti in fase di deploy.

---

## 6. Conservazione dei dati (retention)

| Dato                                | Conservazione                                                         |
| ----------------------------------- | -------------------------------------------------------------------- |
| Dati account e sanitari             | finché l'account esiste; rimossi in cascata alla cancellazione account |
| Token monouso                       | fino a scadenza (24h / 60 min) o consumo                             |
| Sessioni                            | fino a scadenza (30gg) o revoca                                      |
| `audit_logs`                        | conservati secondo policy di sicurezza; `actor/target` → NULL se l'utente è cancellato |
| Backup database                     | `BACKUP_RETENTION_DAYS` (default 30); dump `pg_dump` compresso (`.sql.gz`), da cifrare a riposo con la passphrase dedicata |
| Inviti caregiver                    | scadenza a 7 giorni; revocabili in qualsiasi momento                 |

La cancellazione account (`DELETE /api/auth/account`, con conferma password) revoca tutte le
sessioni e rimuove l'utente; il `CASCADE` elimina letture, eventi, dispositivi, notifiche,
condivisioni e consensi.

---

## 7. Diritti dell'interessato (come sono realizzati)

| Diritto GDPR                     | Implementazione                                                    |
| -------------------------------- | ----------------------------------------------------------------- |
| Accesso / portabilità (art. 15,20) | `GET /api/export` scarica un JSON completo (account, letture, eventi, dispositivi, condivisioni) |
| Rettifica (art. 16)              | modifica di impostazioni, eventi, dispositivi dal frontend         |
| Cancellazione / oblio (art. 17)  | `DELETE /api/auth/account` con conferma password e cascata         |
| Limitazione / opposizione        | disattivazione notifiche, revoca delle condivisioni caregiver      |
| Consenso (art. 7)                | `consent_records` versionato (Termini + Privacy) alla registrazione |
| Revoca condivisione              | `DELETE /api/sharing/outgoing/:id`                                 |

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

Elementi **placeholder** da completare con i dati reali del titolare prima della
pubblicazione:

- Identità/contatti del **titolare del trattamento** e del DPO (se nominato).
- Provider **SMTP** e **Web Push** effettivamente usati e relativa localizzazione server.
- Versione definitiva di **Termini** e **Privacy** (costanti `TERMS_VERSION` /
  `PRIVACY_VERSION`).
- Basi giuridiche e misure aggiuntive per i dati sanitari (art. 9.2).
- Policy di conservazione degli `audit_logs` e delle procedure di risposta alle richieste
  degli interessati.
