# Student Marketplace – Secure Software Development (CMP-X306)

Web app: buy and sell second-hand items between students.
Stack: React (Vite) frontend, Node/Express backend, PostgreSQL in Docker, nginx TLS proxy.

## Local setup (every team member, fresh machine)

1. Install Docker Desktop (engine running), Node.js 20+, and Git.

2. Clone and enter the project:
   git clone https://github.com/lybaa786/securesoftware.git
   cd securesoftware

3. Create the Docker environment file in the project ROOT (next to docker-compose.yml).
   Copy the variable names from .env.example if present, or use:

   POSTGRES_USER=marketplace
   POSTGRES_PASSWORD=choose-your-own
   POSTGRES_DB=student_marketplace

   NEVER commit this file (.env). It holds secrets.

4. Start the database:
   docker compose up -d
   docker ps        # student_marketplace_db should be Up

5. Create the database schema (PowerShell, run all four):
   Get-Content backend\migrations\000_init.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   Get-Content backend\migrations\001_add_product_images.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   Get-Content backend\migrations\002_messages.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   Get-Content backend\migrations\003_product_feedback.sql -Raw | docker exec -i student_marketplace_db psql -U marketplace -d student_marketplace
   (adjust -U and -d if your POSTGRES_USER / POSTGRES_DB differ)

6. Create backend/.env (copy the names from backend/.env.example).
   Use the SAME user/password/db as step 3, plus:
   SESSION_SECRET = any random string of 32+ characters
   DB_PORT=5433

7. Install and run the backend (leave this terminal open):
   cd backend
   npm install
   node src/server.js
   Expect: "Student Marketplace API running at http://127.0.0.1:5000"

8. Frontend in a SECOND terminal:
   cd frontend
   npm install
   npm run dev
   Open the printed URL (usually http://localhost:5173).

## Troubleshooting

- "Cannot find module X"        -> you skipped npm install in that folder.
- ECONNREFUSED 127.0.0.1:5433   -> database container not running (step 4).
- relation "products" does not exist -> migrations not applied (step 5).
- password authentication failed -> backend/.env and root .env disagree.
- "Invalid security token" on login -> you are on plain HTTP with the
  production cookie config; use the TLS setup (nginx, https://localhost:8443)
  or temporarily set cookie secure:false for local dev only (never commit that).

## Security notes

- All testing happens ONLY against local Docker instances.
- Real secrets live in .env files, which are gitignored.
- Each team member runs their own isolated database instance.
