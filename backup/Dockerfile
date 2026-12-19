FROM postgres:16-alpine
RUN apk add --no-cache gnupg
COPY --chmod=755 backup.sh /usr/local/bin/backup
COPY --chmod=755 restore.sh /usr/local/bin/restore
# The postgres image's entry point is for running a database server.
ENTRYPOINT []
CMD ["backup"]
