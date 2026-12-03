# Backup cifrati e ripristino

Servizio del profilo `prod` di Docker Compose. Esegue periodicamente un dump del
database PostgreSQL, lo comprime, lo cifra e ne verifica l'integrità. Include una
verifica periodica di ripristino su un database isolato.

## Flusso del backup

1. `pg_dump` (formato plain SQL).
2. `gzip` in streaming.
3. Cifratura **AES-256-GCM** in streaming (tag in coda).
4. Scrittura su file temporaneo, `rename` a `.sql.gz.enc` **solo** dopo cifratura e
   verifica di integrità riuscite (nessun backup parziale valido).
5. Scrittura del checksum `.sha256`.
6. Applicazione della retention per data di modifica.

Formato del file cifrato: `[1 byte versione][12 byte IV][N byte ciphertext][16 byte authTag]`.

## Variabili d'ambiente

| Variabile                             | Significato                                                        |
| ------------------------------------- | ------------------------------------------------------------------ |
| `BACKUP_ENCRYPTION_KEY`               | Chiave AES-256-GCM, 32 byte in base64. **Preferita.**              |
| `BACKUP_ENCRYPTION_PASSPHRASE`        | Alternativa: passphrase da cui derivare la chiave (scrypt).        |
| `BACKUP_ENCRYPTION_SALT`              | Salt per la derivazione da passphrase.                             |
| `BACKUP_RETENTION_DAYS`               | Retention dei backup (default 30).                                 |
| `BACKUP_INTERVAL_HOURS`               | Intervallo tra i backup (default 24).                              |
| `BACKUP_VERIFY`                       | Verifica l'integrità subito dopo la creazione (`true`).            |
| `BACKUP_RESTORE_CHECK_INTERVAL_HOURS` | Intervallo della verifica di ripristino (default 168 = 7 giorni).  |
| `POSTGRES_*` / `DATABASE_URL`         | Connessione al database di origine.                                |

La **chiave non va mai conservata insieme ai backup**: fornisci solo via secret o
variabile d'ambiente. Senza chiave né passphrase il servizio termina con errore.

## Backup manuale

```sh
docker compose run --rm backup node backup.mjs --once
```

## Verifica di ripristino (database isolato)

```sh
docker compose run --rm backup-restore-check node verify-restore.mjs --once
```

Decifra l'ultimo backup, lo ripristina in un database `{POSTGRES_DB}_restore_check`,
controlla schema e una query minima, quindi elimina il database di verifica.

## Ripristino manuale

```sh
# Dry-run: mostra cosa verrebbe fatto, senza applicare modifiche.
node restore.mjs /backups/glicemate-YYYYMMDDTHHMMSS.sql.gz.enc

# Ripristino effettivo su un database (default: quello di origine).
node restore.mjs /backups/glicemate-YYYYMMDDTHHMMSS.sql.gz.enc glicemate --yes
```

Il ripristino sovrascrive i dati del database di destinazione con quelli dell'istantanea.

## Dati di un account cancellato e ripristino di un backup precedente

Un backup è un'**istantanea puntuale**. Ripristinando un dump **precedente** alla
cancellazione di un account, quell'account e **tutti i suoi dati tornano presenti**.

Conseguenze operative:

1. Il ripristino è un'operazione amministrativa consapevole.
2. Dopo un ripristino, le **cancellazioni già evase e successive all'istantanea vanno
   rieseguite**: l'operatore deve riconciliare i backup con l'elenco delle cancellazioni
   avvenute dopo la data del dump.
3. I backup conservano i dati anche dopo la cancellazione per tutta la finestra di
   retention (`BACKUP_RETENTION_DAYS`, default 30 giorni).

## Test automatici

I test di cifratura/decifratura (round-trip, manomissione, versione, integrità dello
streaming) sono in `apps/api/tests/backup.test.ts` e si eseguono con i test dell'API.
