# Immagine del servizio di backup.
# Base postgres:16-alpine per avere pg_dump/psql, con Node.js aggiunto per la
# cifratura autenticata AES-256-GCM (openssl enc non supporta AEAD).
FROM postgres:16-alpine

RUN apk add --no-cache nodejs

WORKDIR /opt/backup
COPY docker/backup/backup.mjs docker/backup/verify-restore.mjs docker/backup/restore.mjs ./
COPY docker/backup/lib ./lib

# Comando di default: ciclo di backup. Il servizio di verifica ripristino
# sovrascrive il comando con `node verify-restore.mjs`.
ENTRYPOINT ["node"]
CMD ["backup.mjs"]
