# KRM Rice Retailing Management System

A secure, multi-branch rice retailing web system built with Next.js, Tailwind CSS, and PostgreSQL.

## Features

- **Authentication**: Self-register with owner approval, JWT + refresh tokens
- **Branch Management**: Manage 3 branches (or more). Staff are restricted to their assigned branch.
- **Products & Stock**: Product catalog, stock per branch, low-stock alerts, and atomic stock transfers.
- **Sales & POS**: Multi-item POS cart with hybrid unit pricing (Sacks & Kilos) grouped into single checkout transactions. Atomic inventory deduction upon checkout. Allowed cross-branch selection for POS sales.
- **Customers & Debts (Utang)**: Manage customer credit. Fixed modal interfaces for adding new debts and processing payments securely (Owner access only).
- **Dashboard**: Sales today/week, pending debts, low-stock alerts
- **User Management**: Owner approves pending registrations, assigns role and branch

## Tech Stack

- **Frontend**: Next.js 16, React 19, Tailwind CSS
- **Backend**: Next.js API Routes (Node.js)
- **Database**: PostgreSQL with Prisma ORM

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env` and set:

- `DATABASE_URL` - PostgreSQL connection string (e.g. from [Neon](https://neon.tech) or [Supabase](https://supabase.com))
- `JWT_SECRET` - A long random string for signing tokens (use `openssl rand -base64 32`)

### 3. Initialize database

```bash
npm run db:push
npm run db:seed
```

The seed creates:

- Owner: `owner@krmrice.com` / `ChangeMe123!` (change after first login)
- 3 branches (Branch 1, 2, 3)
- Sample product (Premium Rice) with stock

### 4. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

1. Push to GitHub and connect the repo to Vercel.
2. Add environment variables: `DATABASE_URL`, `JWT_SECRET`, `NEXT_PUBLIC_APP_URL` (your Vercel URL).
3. Use a serverless-compatible PostgreSQL (Neon, Supabase, or Railway).
4. Deploy. Run migrations manually: `npx prisma db push` (from local with production DATABASE_URL) or use a CI step.

## Security

- Passwords hashed with bcrypt (12 rounds)
- JWT access tokens (15 min), refresh tokens (7 days)
- RBAC: owner, branch_manager, staff
- Branch-scoped access: staff/manager see only their branch
- Security headers: X-Frame-Options, X-Content-Type-Options, Referrer-Policy
- Input validation with Zod
- Parameterized queries via Prisma (no SQL injection)

## License

Private - KRM Rice Retailing
