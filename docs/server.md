# Deploy the standalone server

In GitHub open **Actions → Server artifact → Run workflow**, select main and run it.
Pushes to main also build an archive. Download the artifact for your commit within
14 days and unzip it. Use the resulting tarball and checksum together.

Target Linux x86-64 with glibc (Ubuntu 24.04 runner), Node.js 24 and npm.
No repository checkout or npm install is needed on the server. Use a dedicated
unprivileged service account with write access to its application and data directories.
Run the following from the directory containing the downloaded files.

```bash
sha256sum -c pratsia.tar.gz.sha256
mkdir -p "$HOME/pratsia/releases" "$HOME/pratsia/data"
release=$(mktemp -d "$HOME/pratsia/releases/app.XXXXXXXX")
tar -xzf pratsia.tar.gz -C "$release"
cd "$release"
export PRATSIA_DATA_DIR="$HOME/pratsia/data"
export PRATSIA_ORIGIN=https://jobs.example.org
export HOSTNAME=127.0.0.1 PORT=3000
npm start
```

Replace the origin with the exact external URL without a trailing slash.
Use a reverse proxy for HTTPS. For persistent operation set this release as
the service working directory and supply the same environment variables to
the service. npm start applies migrations and starts server.js. Keep secrets
and the absolute SQLite directory outside the release. A new database starts
empty. Local development users and articles are not included.

## Moderator access

Register the account on the deployed site. In another shell as the same service
user, change into the same extracted directory and export the same absolute
PRATSIA_DATA_DIR. The CLI reads process environment variables directly.
After email verification run the following with the actual address.

```bash
export PRATSIA_DATA_DIR="$HOME/pratsia/data"
npm run moderator -- grant editor@example.org
```

Append --mailbox-verified-by-operator only if you independently verified
ownership. Sign in again after grant or revoke. Open /admin/articles.
To remove access use npm run moderator -- revoke editor@example.org.

## Updates

Stop the previous service, run npm run db:backup in the previous release
with the same data directory, and retain the backup separately. Extract into
a fresh directory, point the service at it and start it with the same data
directory. Check /api/jobs and /articles. Use one application instance with
a persistent local SQLite volume.
