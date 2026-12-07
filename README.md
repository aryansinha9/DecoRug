# Decorug Castle Hill — website + staff dashboard

The functional foundation for the **Website Master Blueprint**: one Next.js app and one
PostgreSQL database shared by the public website and the staff dashboard. Visual design
is deliberately minimal — see [Restyling](#restyling-the-visual-design-comes-later).

**Stack:** Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Prisma 6 ·
PostgreSQL (Supabase in production) · Tailwind 4 · Vitest. Suggested hosting: Vercel.

---

## Run it locally

Requirements: Node 20+, a local PostgreSQL.

```bash
cp .env.example .env          # then edit DATABASE_URL / DIRECT_URL / AUTH_SECRET
npm install
npm run db:migrate            # creates the tables
npm run db:seed               # example rugs, flooring, carpet, guides, FAQs, staff
npm run dev                   # http://localhost:3000
```

Staff dashboard: <http://localhost:3000/dashboard> — the seed creates three example
accounts (`owner@decorug.test`, `sales@decorug.test`, `content@decorug.test`) with the
password from `SEED_STAFF_PASSWORD`. **All seeded data is placeholder** — replace with
the store's real range, details and policies before launch.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Unit tests (stock labels, filters, Finder, hours, roles, validation…) |
| `npm run typecheck` / `npm run lint` | Type and lint checks |
| `npm run build` | Production build |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Reset catalogue + content to example data (keeps enquiries) |
| `npm run db:studio` | Browse the database |

---

## How it maps to the blueprint

### Public website (`src/app/(site)`)

| Blueprint | Route | Notes |
| --- | --- | --- |
| §4 Homepage | `/` | 8 sections; featured rugs pulled live; reviews only if real ones exist |
| §5 All Rugs | `/rugs` | Search, 5 primary filters + "More filters", faceted counts (options with no matches are hidden), sort, pagination, Finder card in grid, empty state |
| Rug collections | `/rugs/collections/[slug]` | Saved filter views managed in the dashboard |
| §6 Rug page | `/rugs/[slug]` | Gallery + zoom, per-size price & stock, "Checked 2 days ago", open-now prompt, advice blocks (approved only, "ask us" fallback), spec table, similar rugs with a "how it differs" line, sticky mobile bar, Product JSON-LD |
| §7.1 Rug Finder | `/rugs/finder` → `/rugs/finder/results` | 6 steps, skip/back/progress, size presets + measurement → size, verified-attributes-only matching, relaxes and explains |
| §7.2 Shortlist | `/shortlist` | Stored on the device (no account), header count, send to store |
| §7.3 Compare | `/rugs/compare?ids=` | Up to 3, tray at the bottom of the screen |
| §7.4 Delivery request | `/rugs/request-delivery` | Pre-filled rug/size, quantity, address and access notes |
| §8 Flooring | `/flooring`, `/flooring/[type]`, `/flooring/[type]/[product]` | Comparison grid, by room, 9-part type template, customer/technical product page |
| §9 Carpet | `/carpet`, `/carpet/[type]`, `/carpet/[type]/[product]` | By room / lifestyle (only where data supports it), range filters (colour, fibre, pile, room, price band) |
| §10 Quote form | `/quote` | 5 steps, "not sure" everywhere, direct file uploads, draft kept on device, pre-filled from the page or shortlist |
| §11 Visit Us | `/visit` | All 10 sections with anchors (`#what-to-bring` etc.), live open/closed, map, consultation request |
| Guides / FAQs / policies | `/guides`, `/faqs`, `/policies/[slug]` | Markdown, editable in the dashboard |
| Thank-you pages | `/thank-you/[token]` | Response-time promise, what happens next, hours, directions, what to bring |
| Search, gallery | `/search`, `/gallery` | |
| SEO basics | `sitemap.xml`, `robots.txt` | Per-page titles/descriptions, LocalBusiness, Product, FAQ and Breadcrumb JSON-LD |

Every form: server-side validation, honeypot + signed timing token + per-IP rate limit
(no CAPTCHAs), customer de-duplication by email/phone, a reference number, a customer
confirmation email and a store notification email.

### Staff dashboard (`src/app/dashboard`)

| Blueprint §13 module | Route |
| --- | --- |
| Today | `/dashboard` — new enquiries, follow-ups due, stock alerts (last one, sold out, featured unavailable, stale counts), planned visits, activity |
| Rug inventory | `/dashboard/rugs` — per-size stock with one-tap −1/+1, reason, confirm; `/dashboard/rugs/new` guided 4-part form |
| Product editor | `/dashboard/products/[id]` — basics, sizes & prices, details/specs, advice blocks (draft from recorded facts → approve), photos (upload, drag to reorder, alt text), documents, stock + change history, publish checklist, staff preview of drafts |
| Flooring & carpet | `/dashboard/catalogue`, `/dashboard/catalogue/types` (type pages) |
| Enquiries | `/dashboard/enquiries` — every form in one list; detail page with status pipeline (New → Contacted → Quoted → In progress → Won/Lost with reason), assign, notes/calls, follow-ups, uploads, "mark sold" (takes rugs off stock) |
| Quotes & projects | `/dashboard/quotes` — pipeline board |
| Customers | `/dashboard/customers` — one profile per customer with every enquiry, note, file |
| Tasks | `/dashboard/tasks` |
| Guides & FAQs, policies, reviews, gallery, collections | `/dashboard/content/*`, `/dashboard/collections` |
| Reports | `/dashboard/reports` — the §15 metrics by month, lost reasons, sources, stock history |
| Settings | `/dashboard/settings` — address, hours + holidays, response-time promise, notification emails, price display, stock-label thresholds; staff accounts; email log |

Roles: **Owner/manager** (everything), **Sales** (products, stock, enquiries, customers,
tasks), **Content helper** (guides, FAQs, product descriptions/advice only). Every change
is written to an audit log; every stock change records old/new/who/when/why.

### The "one system" rule (§15)

Stock is stored per size. The public label (In stock / Limited / Enquire / Out of stock)
is computed on every request from the count, how recently it was checked and the
thresholds in Settings, so a −1 in the dashboard changes the product page, catalogue
filters, homepage, Finder and Compare immediately. Customers never see the number.

---

## Code map

```
prisma/schema.prisma        All data (products, sizes, stock history, enquiries, customers, tasks, content, settings)
prisma/seed.ts              Example data (placeholder)
src/lib/stock.ts            Public stock labels
src/lib/catalogue/          Rug summaries, filters/facets, flooring & carpet queries, spec fields
src/lib/finder.ts, sizing.ts  Rug Finder matching and size suggestions
src/lib/enquiries/          Form schemas, enquiry creation, emails
src/lib/auth/               Sessions (hashed tokens, httpOnly cookie), scrypt passwords, role permissions
src/lib/spam.ts             Honeypot, signed timing token, rate limits
src/lib/storage.ts          Local disk or Supabase Storage; signed direct uploads
src/lib/email.ts            Log or Resend driver; every email recorded
src/lib/hours.ts, dates.ts  Opening hours and day boundaries in the store's timezone
src/app/(site)/             Public website
src/app/dashboard/          Staff dashboard + server actions
tests/                      Unit tests for the business rules
```

---

## Deploying (Vercel + Supabase)

1. **Supabase:** create a project. From **Connect**, copy the *Transaction pooler* string
   (port 6543) into `DATABASE_URL` and add `?pgbouncer=true&connection_limit=1`; copy the
   *Session pooler* string (port 5432) into `DIRECT_URL`. Replace `[YOUR-PASSWORD]` in both
   with the database password (URL-encode `@ : / ? # %` if it has any).
   Create two Storage buckets: `public-media` (**public**) and `customer-uploads` (**private**).
2. **Vercel:** import the repo and set every variable from `.env.example`, with
   `SITE_URL` = the site's own address (not the Supabase URL), a strong `AUTH_SECRET`,
   `STORAGE_DRIVER=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (the `sb_secret_…` key from
   API Keys, or the legacy service_role key), `CRON_SECRET`,
   and, once Resend is set up, `EMAIL_DRIVER=resend` + `RESEND_API_KEY` + `EMAIL_FROM`.
   Redeploy after changing variables.
3. **Migrations run automatically:** Vercel uses the `vercel-build` script, which runs
   `prisma migrate deploy` (through `DIRECT_URL`) before `next build`. A wrong database URL
   therefore fails the build with a clear error instead of breaking the live site.
   Preview deployments migrate whichever database their variables point at.
4. **First owner account:** from your own machine, run
   `DATABASE_URL="<the Session pooler URL>" npm run create-owner` and answer the prompts.
   Running it again for an existing email makes that account an owner with a new password.
   (Don't seed production: the seed adds example products and staff.)
5. `vercel.json` schedules `/api/cron/cleanup` daily (removes abandoned uploads and expired sessions).

---

## Restyling (the visual design comes later)

The UI uses plain, accessible defaults on purpose. Design tokens and component classes
(`.btn`, `.btn-primary`, `.card`, `.panel`, `.input`, `.badge-*`, `.prose-content`, …) live in
`src/app/globals.css`, so most restyling happens there. Image slots that need real
photography currently render a neutral "Photo coming soon" block (`<Img src={null}>`),
and the Finder's "Help me choose" cards have a `diagram` placeholder for room illustrations.

---

## Still to decide (blueprint §17) — and where it plugs in

| Decision | Where it's handled |
| --- | --- |
| #1 Show rug prices? | Settings → "Show rug prices" (All / From / None) |
| #2 Stock to the public | Status labels only (built) |
| #3 Delivery area & cost | Settings → delivery areas text; quoted per request |
| #4 How remote buyers pay | Staff send an invoice/payment link manually (Phase 4: online payments) |
| #5 Returns policy | Dashboard → Policies (seeded as a draft placeholder) |
| #6 Measure & install? | Edit the process steps in `flooring/page.tsx` / `carpet/page.tsx` and FAQ |
| #7 Range stocked | Dashboard → Flooring & carpet → Types (only publish what's stocked) |
| #8 Response-time promise | Settings → response-time promise |
| #9 Take-home samples | Not built (Phase 2: sample requests) |
| #10 Trade path | Quote form already asks home vs commercial |
| #11 Consultation bookings | Request form on Visit Us (Phase 4: live calendar) |

### Later phases (not built)

- **Phase 3 assistant.** The data it needs is already structured: products and sizes,
  approved advice, guides, FAQs and store settings. The advice editor's
  "Draft from recorded facts" button marks where AI drafting would plug in (staff approval
  is already enforced). Still to build: the chat UI, the model connection, and the
  unanswered-questions log.
- **Phase 2/4 extras:** sample requests, Google Reviews sync (reviews are entered manually
  for now), automated follow-up emails, online payments, room visualisation.
