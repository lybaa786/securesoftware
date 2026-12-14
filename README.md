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

4. Generate the local TLS certificate (one command):

       mkdir certs
       docker run --rm -v "${PWD}/certs:/certs" alpine/openssl req -x509 \
         -nodes -newkey rsa:2048 -days 365 \
         -keyout /certs/localhost-key.pem -out /certs/localhost.pem \
         -subj "/CN=localhost"

5. Build and start ALL services (database, backend, frontend, nginx):

       docker compose up -d --build

   First build takes a few minutes. Then check:

       docker compose ps    # expect FOUR services Up

6. The database schema is created AUTOMATICALLY.
   docker-compose.yml mounts backend/migrations into the database
   container, and Postgres runs every .sql file there (000, 001,
   002, 003...) the first time it starts with an empty database.

   Check the tables exist:

       docker exec -it student_marketplace_db psql -U marketplace -d student_marketplace -c "\dt"

   Expect: categories, messages, product_comments, product_reviews,
   products, session, users, wallet_transactions, wallets.

   Already had a database before this change, or added a NEW
   migration later? Auto-run only happens on an empty database, so
   run the new files by hand (adjust -U / -d to your .env values).
   Every migration is safe to run more than once:

       Get-Content backend\migrations\003_product_feedback.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
       Get-Content backend\migrations\004_seed_data.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
       Get-Content backend\migrations\005_wallet.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace

## Sample data (test accounts)

Migration 004 adds 5 example listings (textbook, calculator, desk,
chair, hoodie) and 3 test accounts. All use the password
`TestPassword123!`:

| Email                    | Role    |
|--------------------------|---------|
| admin@example.com        | admin   |
| test.user@example.com    | student |
| other.user@example.com   | student |

These are TEST credentials for local demos only. You can still
register your own accounts and add your own listings as normal.

7. Open the site:

       https://127.0.0.1:8443

   The browser will warn "Your connection is not private" because the
   certificate is self-signed (expected for local testing).
   Click Advanced -> Proceed.

## Wallet

- Top up £1–£200 at a time, up to a £1,000 balance.
- "Buy with Wallet" on another student's listing pays the seller and marks the listing as sold.
- The transaction history shows every top-up, purchase and sale.

Run the backend unit tests:

    cd backend
    npm test

## Creating an admin account

Everyone who registers is a `student`. There is no web page to become
an admin. Register normally on the site, then promote the account
directly in the database (replace the email):

    "UPDATE users SET role = 'admin' WHERE email = 'you@example.com';" | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace

Log out and back in. An "Admin Dashboard" button appears in the
navbar, with site stats and a table to remove listings.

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
         Postgres only reads POSTGRES_PASSWORD on first creation, so
         the old password is still stored in the volume. Reset it:
             docker compose down -v
             docker compose up -d --build
         The -v flag deletes the marketplace_data volume (ALL data).
         Plain `docker compose down` keeps the volume and the
         problem stays.
- relation "products" / "product_reviews" does not exist
      -> tables missing. Easiest fix on a test machine:
         docker compose down -v, then up again (step 6 auto-runs).
- Login fails with "Invalid security token" / you are logged out
  straight away
      -> the session cookie is not being set. Make sure you use
         https://127.0.0.1:8443 and backend/src/server.js has
         app.set('trust proxy', 1).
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
