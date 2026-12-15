# Aicolate --- Fashion E-commerce

> **Document status:** Project documentation draft for final integration
> and academic submission. This README distinguishes previously
> completed work from features that still require final frontend
> integration or verification. Replace every repository-specific
> placeholder with values confirmed from the final source code before
> submission.

## 1. Project Overview

Aicolate is a full-stack fashion e-commerce web application. Customers
can discover fashion products, choose product variants, manage a
shopping cart, place and track orders, and use the Outfit Finder to
explore outfit combinations. Administrators can manage the product
catalog, orders, users, reviews, and order notifications.

The application is designed with a Contemporary / Premium Editorial
visual direction using Playfair Display and DM Sans typography, with an
ivory, cream, beige, espresso, and ink color palette.

**Project scope for this completion phase:** finish the remaining
e-commerce frontend integrations, add customer order-confirmation email,
perform regression and end-to-end testing, and prepare technical and
user documentation.

**Explicitly out of scope:** AI features (including Ollama, Qwen,
chatbot functionality, or paid AI APIs) and public deployment.

## 2. Technology Stack

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Frontend                            React 18, Vite 5, JavaScript

  Routing                             React Router 6

  HTTP client                         Axios

  Backend                             Node.js, Express 5 (ES Modules)

  ORM                                 Prisma 6

  Database                            PostgreSQL

  Authentication                      JWT in an HttpOnly cookie

  Password hashing                    bcryptjs

  Email                               Nodemailer with Gmail SMTP
                                      (existing OTP/password-recovery
                                      integration; order confirmation is
                                      planned for this completion phase)

  Currency                            VND
  -----------------------------------------------------------------------

## 3. Main Features

### Guest

-   View the home page and browse the product catalog.
-   Search, filter, sort, and paginate supported product listings.
-   Browse categories and styles.
-   View product details, variants, color-specific galleries, and public
    reviews.
-   Register or log in.

### Customer

-   Register, log in, log out, and verify an email address using OTP.
-   Recover a password through the email-based reset flow.
-   View and update profile information; change password.
-   Browse products and select variants.
-   Add products to the cart, change quantities, and remove items.
-   Checkout and view the order-success page.
-   View order history, order details, and status history.
-   Cancel an order when the business rules permit.
-   Use Outfit Finder, replace recommended items, and save/view/delete
    outfits.
-   View public product reviews and, when eligible, create/edit/delete
    their own review.
-   **Planned for final integration:** receive an order-confirmation
    email after successful checkout.

### Administrator

-   View the Admin Dashboard.
-   Manage products, variants, and product images, including
    color-specific images.
-   Manage categories and styles.
-   View and manage orders using permitted status transitions.
-   View and manage users within authorization rules.
-   Moderate product reviews.
-   **Frontend integration to verify:** view order notifications, unread
    count, notification details, and read states.

## 4. Project Status at Documentation Time

  ---------------------------------------------------------------------------------
  Area                    Known status               Evidence / next action
  ----------------------- -------------------------- ------------------------------
  Phase 1 ---             Completed                  Previously approved
  Architecture                                       

  Phase 2 --- Database    Completed                  Prisma schema and migrations
                                                     implemented; validate final
                                                     migration state

  Phase 3 --- Backend     Completed                  Modules 3.1--3.7 previously
  core                                               tested

  Email OTP / Forgot      Implemented                Re-run automated and manual
  Password                                           tests on final integrated
                                                     branch

  Reviews Backend         **PASS (reported)**        User-reported
                                                     `npm run test:reviews` passed
                                                     all tests

  Notifications Backend   **PASS (reported)**        User-reported
                                                     `npm run test:notifications`
                                                     passed all tests

  Phase 4 --- Frontend    Completed previously       Modules 4.1--4.6 manually
  core                                               tested in earlier phase

  Product images by color Implemented                Verify representative products
                                                     and colors in browser

  Customer Reviews        Pending final              Product Detail review summary,
  Frontend                integration/verification   list, form, ownership actions

  Admin Review Moderation Pending final              Admin list, filters,
  Frontend                integration/verification   pagination,
                                                     hide/restore/delete

  Admin Notifications     Pending final              Header bell, unread count,
  Frontend                integration/verification   panel/page, read actions,
                                                     order navigation

  Order-confirmation      Planned for this           Implement using existing
  email                   completion phase           SMTP/Nodemailer; add tests

  Full regression testing Pending                    Record actual command output
                                                     and manual test evidence

  Final report package    In preparation             Update after code freeze and
                                                     test execution
  ---------------------------------------------------------------------------------

A backend test passing does not prove that its frontend integration is
complete. Do not mark a feature as fully complete until the integrated
user flow has been tested.

## 5. Repository Structure

The exact nesting must be confirmed from the final Git branch. The
logical structure is:

``` text
aicolate-fashion/
├── backend/
│   ├── prisma/
│   ├── scripts/
│   ├── src/
│   ├── package.json
│   └── .env
└── frontend/                 # May be nested under clothing-store in the working repository
    ├── public/
    │   └── products/
    ├── src/
    ├── package.json
    └── .env
```

In the current development workspace, the repository has also been
worked on under a `clothing-store` directory. Use the actual paths from
the integrated branch rather than assuming this diagram is an exact
directory listing.

## 6. Prerequisites

-   Git.
-   Node.js and npm versions compatible with the lockfiles and
    dependencies.
-   PostgreSQL.
-   Visual Studio Code or another code editor.
-   A Gmail account configured for SMTP if email functionality is to be
    tested.

The project has been developed locally on Windows. The commands below
use PowerShell-style placeholders.

## 7. Clone and Select the Integrated Branch

``` powershell
git clone <REPOSITORY_URL>
cd <REPOSITORY_FOLDER>
git branch
git switch <INTEGRATED_BRANCH>
```

The known branches are `main`, `develop`, `feature/backend`,
`feature/database`, and `feature/frontend`. Do not delete or merge
branches as part of setup. The team must first identify which branch
contains the final integrated code. A feature branch may not contain
changes from other feature branches.

## 8. Configure PostgreSQL

1.  Start the PostgreSQL service.
2.  Create a local database, for example `aicolate_db`.
3.  Note the database username, password, host, and port.
4.  Configure the backend `DATABASE_URL`.

Example format:

``` env
DATABASE_URL="postgresql://<USERNAME>:<PASSWORD>@localhost:5432/aicolate_db?schema=public"
```

Use local credentials only. Never commit real credentials.

## 9. Environment Configuration

Create the backend `.env` file using the exact variable names expected
by the final backend configuration. The following variable is known to
be used:

``` env
DATABASE_URL="postgresql://<USERNAME>:<PASSWORD>@localhost:5432/aicolate_db?schema=public"
OTP_SECRET="<RANDOM_SECRET_AT_LEAST_32_CHARACTERS>"
```

Also configure the existing JWT/cookie and Gmail SMTP settings. **Do not
guess their names**: inspect the backend environment example,
configuration module, and email service.

The frontend development environment previously used:

``` env
VITE_API_BASE_URL=/api
VITE_DEV_API_TARGET=http://localhost:5000
```

The Vite development server proxies `/api` requests to the backend.
Confirm these values against the final Vite configuration.

Do not commit `.env`, SMTP passwords/app passwords, JWT secrets, OTP
secrets, or other credentials. Ensure `.env` files are covered by
`.gitignore`.

## 10. Install Dependencies

Open separate terminals.

**Backend:**

``` powershell
cd <BACKEND_DIRECTORY>
npm install
```

**Frontend:**

``` powershell
cd <FRONTEND_DIRECTORY>
npm install
```

Use the lockfiles and avoid unnecessary dependency upgrades during
finalization.

## 11. Database Setup

From the backend directory:

``` powershell
npx prisma validate
npx prisma migrate status
```

For a new local database, apply committed migrations using the project's
documented migration workflow. For an already initialized database,
inspect migration status before applying anything.

``` powershell
npx prisma migrate deploy
```

If seed data is required, inspect `backend/package.json` and the Prisma
seed configuration, then run only the actual seed command documented
there.

**Data safety:** - Do not run `prisma migrate reset` against a database
containing data that must be preserved. - Do not delete or edit
migrations that have already been applied. - Do not reseed blindly;
inspect whether the seed operation is safe and idempotent. - Back up
important local data before any schema or seed operation.

## 12. Run the Application

First inspect each `package.json` and confirm the available scripts
with:

``` powershell
npm run
```

Typical local commands previously used:

**Backend terminal:**

``` powershell
cd <BACKEND_DIRECTORY>
npm run dev
```

Backend development URL: `http://localhost:5000`

**Frontend terminal:**

``` powershell
cd <FRONTEND_DIRECTORY>
npm run dev
```

Frontend development URL: `http://localhost:5173`

Open `http://localhost:5173` in a browser. If the `dev` script differs,
use the actual script listed in `package.json`.

## 13. Testing

Only run commands that exist in the final `package.json` files.

### Backend

Known scripts reported by the project:

``` powershell
npm run test:reviews
npm run test:notifications
```

Both were reported by the user as passing in the latest test run. Re-run
them on the final integrated branch and preserve the terminal output.

Other backend suites (authentication, OTP, products, cart, checkout,
orders, admin APIs, and regression tests) must be discovered from the
actual `backend/package.json`; do not invent script names.

### Frontend

Previously used commands:

``` powershell
npm test
npm run build
```

Run them from the frontend directory. Save the actual output, date, and
any failure details in the Testing Report.

## 14. Demo Accounts and Seed Data

Use intentionally created seed/demo accounts only. Before submission,
document: - Admin demo email and temporary password. - Customer demo
email and temporary password. - Whether email verification is already
completed. - How to restore or recreate demo accounts safely.

Do not include personal credentials or production secrets in
documentation or Git. If credentials are provided to evaluators, deliver
them through the method approved by the course/team.

## 15. Key Business Rules

-   New registrations receive the `CUSTOMER` role; users cannot assign
    themselves `ADMIN`.
-   JWT authentication uses an HttpOnly cookie; do not store the token
    in local storage.
-   The backend is authoritative for product availability, variant
    stock, prices, order totals, review eligibility, and authorization.
-   Adding an item to the cart does not reserve inventory.
-   Stock is deducted during successful checkout.
-   Customer cancellation is allowed only for `PENDING` orders under the
    current rule; stock restoration follows backend logic.
-   Shipping is VND 30,000, with free shipping at a VND 1,000,000
    subtotal threshold, according to the current business rules.
-   Review eligibility requires a delivered order containing the
    product. The backend performs the final eligibility check.
-   A customer may create one review per product under the current
    uniqueness rule.
-   Hidden reviews are excluded from public reviews and public rating
    aggregates.
-   Order notifications retain stock-after snapshots from the time the
    order is processed.
-   Order-confirmation email must only be attempted after the order
    transaction commits. SMTP failure must not invalidate an
    already-created order. Duplicate checkout requests must not create
    unintended duplicate confirmation messages.

## 16. Email Behavior

The existing email integration uses Nodemailer and Gmail SMTP for OTP
verification and password recovery. The final completion phase adds an
order-confirmation email using the existing mail infrastructure.

The confirmation email is expected to contain the order number/date,
purchased items and selected options, quantities, item prices, subtotal,
shipping fee, total, payment method, and current order status.

The final implementation should track delivery attempts/status and
prevent routine duplicate sends. Email delivery is an external side
effect: it must not be performed inside the database transaction, and an
SMTP error must not turn a committed order into a failed checkout. The
exact retry/outbox design must follow the inspected code and schema.

Until implementation and tests are complete, describe this feature as
**planned/pending verification**, not as an already working feature.

## 17. Troubleshooting

  -----------------------------------------------------------------------
  Problem                             Checks
  ----------------------------------- -----------------------------------
  Frontend cannot reach API           Confirm backend is running, Vite
                                      proxy target is correct, and API
                                      base URL matches configuration.

  Database connection fails           Check PostgreSQL service, database
                                      name, port, credentials, and
                                      `DATABASE_URL`.

  Prisma migration error              Run `npx prisma validate` and
                                      `npx prisma migrate status`;
                                      inspect the error before changing
                                      schema.

  Login/cookie issue                  Check cookie attributes, request
                                      credentials, proxy/origin, and
                                      backend logs.

  OTP email not received              Check SMTP settings and Spam/Junk
                                      folder.

  Order email not received            Verify order committed, delivery
                                      status/log, SMTP configuration, and
                                      recipient address; do not retry
                                      blindly if delivery outcome is
                                      unknown.

  Product image missing               Verify the file exists under
                                      `frontend/public/products/` and
                                      that the stored URL matches the
                                      public path.

  Port already in use                 Identify the process using the port
                                      or configure the ports
                                      consistently.
  -----------------------------------------------------------------------

## 18. Known Scope Limitations

Confirm these against the final implementation before submission: - The
project is intended for local demonstration and is not being deployed
publicly in this phase. - Online payment gateway integration is not part
of the current scope; use the payment method implemented by the project
(currently COD by design). - Product image assets are maintained locally
under the frontend public directory and referenced by database
records. - Any incomplete review, notification, email, or responsive
behavior must be listed in the final Known Issues section. - No
AI/LLM/chatbot feature is included in this submission scope.

