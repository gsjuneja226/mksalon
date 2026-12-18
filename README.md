# MK Salon & Spa — Website & Appointment Management

A production-ready Next.js 15 website with an interactive 3D hero, email-verified customer appointment booking system, real-time availability/capacity/blocking engine, and full staff/owner admin panel for **MK Salon & Spa** (Brows, Lashes, and Facials).

---

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your PostgreSQL/Neon connection string and secrets:
   ```bash
   cp .env.example .env.local
   ```

3. **Run database migrations & seed demo data**
   ```bash
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```
   - Public site: `http://localhost:3000`
   - Design system: `http://localhost:3000/design-system`
   - Customer portal: `http://localhost:3000/account`
   - Admin portal: `http://localhost:3000/admin/login` (seeded owner: `owner@mksalonandspa.com` / `ChangeMe123!`)

---

## Testing & Verification

```bash
npm run lint        # ESLint
npm run type-check  # TypeScript strict check
npm run test        # Vitest unit tests (availability engine + OTP security)
npm run build       # Production build
npm run test:e2e    # Playwright e2e tests (requires running app)
```

---

## Vercel Deployment Checklist

1. Create a **Neon** (or PostgreSQL) database and set `DATABASE_URL` and `DIRECT_URL` in Vercel Environment Variables.
2. Set `AUTH_SECRET`, `CUSTOMER_SESSION_SECRET`, `MANAGE_TOKEN_SECRET`, and `CRON_SECRET` to unique 32+ byte random strings.
3. Set `RESEND_API_KEY` and `EMAIL_FROM` so verification codes and booking emails send in production.
4. Set `NEXT_PUBLIC_SITE_URL` to your production domain (e.g., `https://mksalonandspa.com`).
5. Deploy (`vercel --prod`); `vercel.json` automatically schedules `/api/cron` hourly for 24-hour reminders, pending-approval expiration, and waitlist advancement.
6. Replace `/public/brand/logo.png` with your final PNG logo and update business details in `src/lib/config/salon.ts`.

---

## Owner Guide (Plain Language)

### 1. Live Store Status Controls (`/admin`)
- **Open**: Normal online booking and walk-ins.
- **Busy (+wait)**: Shows a live wait-time banner (e.g., `+30 min`) on the site while still accepting bookings.
- **Full today**: Pauses online bookings for today and offers guests the **Waitlist** or future dates.
- **Booking paused / Closed**: Temporarily pauses online booking or closes a date/range. If existing appointments fall inside a closure, the dashboard lists them with one-click **Keep** or **Cancel & notify customers**.

### 2. Blocks & Busy Periods (`/admin/availability`)
- Block any date/time for the **Whole store** or a **Specific staff member** (one-off or weekly recurring).
- Leave **Capacity override** blank for a full block, or enter a number (e.g., `1`) to create a "Busy" period that limits concurrent bookings.

### 3. Capacity & Booking Windows (`/admin/availability`)
- Set total **Stations / Chairs**, **Max per slot**, **Max bookings per day**, and **Max per staff per day**.
- Control how far ahead guests can book (**Rolling days** or fixed **Open from / Open until** dates).

### 4. Appointment Approvals (`/admin/settings` & `/admin/appointments`)
- Switch between **Auto-confirm** and **Manual approval required** globally (or per service).
- In manual mode, new requests appear as `PENDING_APPROVAL` so you can **Approve**, **Decline**, or **Propose another time**.
