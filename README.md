# Student Marketplace – Secure Software Development (CMP-X306)

Web app: buy and sell second-hand items between students.
Stack: React (Vite) frontend, Node/Express backend, PostgreSQL, nginx TLS proxy –
all running as Docker containers.

## Local setup (every team member, fresh machine)

1. Install Docker Desktop (wait for "Engine running") and Git.
   Node.js is NOT needed: everything runs inside containers.

2. Clone and enter the project:

       git clone https://github.com/lybaa786/securesoftware.git
       cd securesoftware

3. Create the Docker environment file in the project ROOT (next to
   docker-compose.yml). Name it exactly `.env`:

       POSTGRES_USER=marketplace
       POSTGRES_PASSWORD=choose-your-own
       POSTGRES_DB=student_marketplace
       SESSION_SECRET=any-random-string-of-32-characters-or-more

   Use the SAME values in both secrets; never commit this file.
   It is gitignored because it holds credentials.

<<<<<<< HEAD
5. Create the database schema (PowerShell, run all four):
   Get-Content backend\migrations\000_init.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   Get-Content backend\migrations\001_add_product_images.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   Get-Content backend\migrations\002_messages.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   Get-Content backend\migrations\003_product_feedback.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   (adjust -U and -d if your POSTGRES_USER / POSTGRES_DB differ)
=======
4. Generate the local TLS certificate (one command):
>>>>>>> 55d72f3139bca7175ee2c342344fbfede50bcd73

       mkdir certs
       docker run --rm -v "${PWD}/certs:/certs" alpine/openssl req -x509 \
         -nodes -newkey rsa:2048 -days 365 \
         -keyout /certs/localhost-key.pem -out /certs/localhost.pem \
         -subj "/CN=localhost"

5. Build and start ALL services (database, backend, frontend, nginx):

       docker compose up -d --build

   First build takes a few minutes. Then check:

       docker compose ps    # expect FOUR services Up

6. Create the database schema (PowerShell, run all three; adjust
   -U / -d if your POSTGRES_USER / POSTGRES_DB differ):

       Get-Content backend\migrations\000_init.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
       Get-Content backend\migrations\001_add_product_images.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
       Get-Content backend\migrations\002_messages.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace

7. Open the site:

       https://127.0.0.1:8443

   The browser will warn "Your connection is not private" because the
   certificate is self-signed (expected for local testing).
   Click Advanced -> Proceed.

## Making changes

- Frontend or backend code changes require a rebuild of that service:

      docker compose up -d --build frontend
      docker compose up -d --build backend

- New database changes go in a NEW migration file
  (backend/migrations/003_whatever.sql) committed to the repo;
  everyone runs it once against their own database.

## Troubleshooting

- Build fails on `npm ci` with argon2/gyp errors
      -> your Dockerfile is missing the build-tools line
         (RUN apk add --no-cache python3 make g++).
- "Unable to load products" / API calls fail
      -> check `docker compose logs backend --tail 50`.
         "running at http://127.0.0.1:5000" is normal; the
         backend must be reachable from nginx, not the browser.
- ECONNREFUSED / password authentication failed
      -> root .env credentials changed after the database was created?
         docker compose down && docker compose up -d recreates it
         (this DELETES existing data in the container volume).
- relation "products" does not exist
      -> migrations not applied on this machine (step 6).
- "Too many login attempts"
      -> the login rate limiter (10 attempts / 15 min) locked you out.
         Restart clears it: docker compose restart backend
- Browser shows the plain-HTTP error on port 8443
      -> you typed http:// instead of https://

## Security notes

- All testing happens ONLY against local Docker instances.
  Production systems, university infrastructure and any unapproved
  target are strictly off-limits.
- Real secrets live ONLY in .env files, which are gitignored.
  .env.example files contain placeholders only.
- Each team member runs their own isolated stack: own containers,
  own database, own certificate. Nothing is shared at runtime.
- Session cookies are HttpOnly, Secure and SameSite=strict, served
  exclusively over TLS through the nginx proxy.
- Uploaded product images stay on the local filesystem
  (backend/uploads, gitignored) and are never committed.
