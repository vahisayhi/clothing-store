# Aicolate --- Implementation Guide

## 1. Purpose and Status

This document describes the implementation approach, system structure,
development phases, verification process, and final handoff requirements
for Aicolate --- Fashion E-commerce.

It records the known implementation history while clearly separating
completed work from the remaining tasks. It must be reconciled with the
final integrated Git branch before submission.

**Current scope restrictions** - Do not implement AI, Ollama, Qwen,
chatbot, or paid AI services in this phase. - Do not deploy the
application publicly. - Do not rewrite modules that have already passed
unless a reproducible integration defect is found. - Do not reset the
database, delete data, or modify migrations that have already been
applied. - Do not delete or merge Git branches without an explicit team
decision.

## 2. Technology and Architecture

### 2.1 Stack

  Layer              Technology
  ------------------ --------------------------------
  Frontend           React 18, Vite 5, JavaScript
  Routing            React Router 6
  HTTP               Axios
  Backend            Node.js, Express 5, ES Modules
  ORM                Prisma 6
  Database           PostgreSQL
  Authentication     JWT HttpOnly cookie
  Password hashing   bcryptjs
  Email              Nodemailer + Gmail SMTP
  Currency           VND

### 2.2 High-level architecture

``` text
Browser
  |
  v
React 18 + Vite
  |  React Router / Axios / Context / UI components
  |  HTTP requests under /api
  v
Express 5 API
  |  Middleware
  |  Authentication and authorization
  |  Routes / Controllers / Services / Validation
  v
Prisma 6
  |
  v
PostgreSQL

Backend email service
  |
  +---- Gmail SMTP via Nodemailer
         +---- Email OTP
         +---- Forgot Password
         +---- Order Confirmation (planned for final integration)
```

During local development, Vite proxies `/api` requests to the backend.
The backend is authoritative for access control, validation, pricing,
stock, order creation, and review eligibility.

## 3. Phase 1 --- Architecture and Requirements

**Status: Completed previously.**

The project was divided into: - Customer-facing shopping experience. -
Administrator-facing store operations.

The architecture established a React frontend, Express API, Prisma data
layer, and PostgreSQL database. The UI direction was set as Contemporary
/ Premium Editorial with Playfair Display and DM Sans.

## 4. Phase 2 --- Database Design

**Status: Completed previously; final schema/migration validation
remains part of submission checks.**

### 4.1 Main data domains

The known database model areas include: - Users and OTP records. -
Categories, products, variants, product images, styles, and
product-style relations. - Carts and cart items. - Orders, order items,
and order status history. - Saved outfits and saved outfit items. -
Product reviews. - Admin notifications.

### 4.2 Product images by color

`ProductImage` supports an optional color association: - A populated
color identifies images for a specific product color. - A null color
represents a shared image. - The product gallery selects images for the
chosen color and can fall back to shared images according to the
implemented behavior.

### 4.3 Data integrity and migration safety

The database uses relational constraints, indexes, and Prisma
migrations. The final schema is the authority for exact relations and
fields.

Rules for finalization: 1. Inspect `schema.prisma` and migration status
before changes. 2. Create a new migration for any necessary schema
change. 3. Never rewrite an already-applied migration. 4. Never reset a
database containing data that must be retained. 5. Verify seed behavior
before running it against an existing database.

## 5. Phase 3 --- Backend Implementation

**Status: Backend core modules 3.1--3.7 completed previously. Reviews
and Notifications backend tests were also reported PASS.**

### 5.1 Request lifecycle

``` text
HTTP Request
   |
Express Middleware
   |
Authentication / Authorization
   |
Route + Validation
   |
Controller
   |
Service / Business Rules
   |
Prisma
   |
PostgreSQL
```

### 5.2 Authentication and authorization

Known design: - Password hashing with bcryptjs. - JWT in an HttpOnly
cookie. - CUSTOMER and ADMIN roles. - Backend middleware checks
authentication and authorization. - New registrations receive CUSTOMER
role. - User status and token version are checked by backend logic. -
Password reset/change invalidates older sessions through token-version
handling.

### 5.3 Email OTP and password recovery

Known OTP design: - Six-digit OTP. - HMAC-SHA256 using a separate
`OTP_SECRET` (minimum 32 characters). - Five-minute expiration. -
Maximum five attempts per code. - Maximum five sends per hour per email
and purpose. - Sixty-second resend cooldown. - Password-reset token
expires after ten minutes. - Nodemailer with Gmail SMTP. - Development
fallback logging is only permitted when configured by the existing
development implementation; never expose OTPs in production.

### 5.4 Catalog, cart, checkout, and orders

The backend provides catalog, product detail, category, style, cart,
checkout, and order operations.

Checkout business flow: 1. Identify the authenticated customer. 2. Read
the cart and current database product/variant information. 3. Validate
availability and stock. 4. Calculate prices and order totals on the
backend. 5. Create the order and order items. 6. Deduct stock within the
successful database transaction. 7. Create the related order
notification within the backend's established transactional behavior. 8.
Return the created order result.

Stock is not reserved when a cart item is added. Failed checkout must
not leave partial order or stock changes.

### 5.5 Order management

Customer operations include order history, order detail, status history,
and cancellation where permitted. The current customer cancellation rule
allows cancellation only while status is PENDING. Admin order
transitions are restricted by backend business rules.

### 5.6 Outfit Finder and saved outfits

The existing recommendation logic accepts supported criteria and returns
product/outfit suggestions. Related backend operations support
replacement, saved outfit creation/list/detail/deletion, and bulk cart
addition where implemented. This is not an AI integration.

### 5.7 Reviews backend

Known backend rules: - Customer must have a DELIVERED order containing
the reviewed product. - Rating is an integer from 1 to 5. - Comment is
required, trimmed, and limited to 1,000 characters. - One review per
customer/product. - Customer can edit/delete their own review. - Hidden
reviews are excluded from public listing and public aggregates. - Admin
moderation operations are supported.

**Test evidence available:** user reported `npm run test:reviews` passed
all tests. Re-run on the final integrated branch and attach actual
output to the test report.

Do not rewrite this backend module unless integration reveals a
reproducible defect.

### 5.8 Notifications backend

Known backend behavior: - Successful checkout creates one notification
associated with the order. - Notification records include order/item
details and stock-after snapshots. - Snapshots preserve the stock value
at order processing time. - Admin can list notifications, retrieve
unread counts, mark one read, and mark all read. - Read state is global
across Admins in the current implementation.

**Test evidence available:** user reported `npm run test:notifications`
passed all tests. Re-run on the final integrated branch and attach
actual output.

Do not rewrite notification creation, checkout, or stock snapshot logic
unless a concrete defect is demonstrated.

## 6. Phase 4 --- Frontend Implementation

**Status: Base frontend modules 4.1--4.6 were completed and manually
tested in the earlier phase. Final regression and new integration work
remain.**

### 6.1 Foundation and design system --- 4.1

Known elements: - Axios API client. - Authentication context. - Route
guards. - Customer and Admin layouts. - Shared UI primitives and design
tokens. - Typography and global visual styles.

### 6.2 Home, catalog, product detail --- 4.2

Known elements: - Home page. - Product listing and category pages. -
Product detail page. - Search, supported filters, sorting, and
pagination. - Product gallery and variant selection.

### 6.3 Cart, checkout, order success --- 4.3

Known elements: - Cart context and cart services. - Add/update/remove
cart item. - Checkout flow. - Order success page.

Backend remains authoritative for prices, stock, shipping, and order
creation.

### 6.4 Customer account and orders --- 4.4

Known elements: - Order history and detail. - Status timeline. -
Customer cancellation when allowed. - Profile update. - Change password.

### 6.5 Outfit Finder and saved outfits --- 4.5

Known elements: - Outfit criteria form. - Recommendation results. -
Replace item. - Save outfit. - Saved outfit list/detail/delete.

### 6.6 Admin pages --- 4.6

Known elements: - Dashboard. - Product list/create/edit. - Variants and
product images. - Categories and styles. - Orders and order detail. -
Users and user detail.

### 6.7 Remaining frontend integration

The following tasks should be completed in bounded groups.

#### A. Customer Reviews on Product Detail

-   Display average rating, review count, and 1--5 star distribution.
-   Display public review list with reviewer name, rating, comment,
    date, and verified-purchase label.
-   Use API pagination or load-more behavior.
-   Show create/edit/delete controls only where appropriate.
-   Let backend response determine eligibility; do not use frontend
    assumptions as authorization.
-   Show a clear message when the backend rejects review creation
    because the customer is ineligible.
-   Preserve Guest access to public reviews.

#### B. Admin Review Moderation

-   Add a page under the existing Admin layout.
-   Display product, reviewer, rating, comment, created date, and
    visibility.
-   Add rating and visibility filters.
-   Add search only if the existing API supports it.
-   Add pagination.
-   Support hide, restore, and confirmed delete.
-   Reuse existing design system and API client.

#### C. Admin Notifications

-   Add notification bell and unread count in Admin Header.
-   Add notification panel or page.
-   Display order number, time, status, products, variant/color/size,
    quantity, and stock-after snapshot.
-   Display read/unread state.
-   Support mark one read and mark all read.
-   Clicking a notification opens the corresponding Admin Order Detail.
-   Use simple polling only if necessary; avoid adding WebSocket
    infrastructure.
-   Consume the existing backend contract; do not recreate notifications
    or alter checkout logic.

#### D. Customer Order-Confirmation Email

-   Reuse existing Nodemailer/Gmail SMTP configuration and email
    service.
-   Send to the customer's registered email only after the order
    transaction commits.
-   Include order number/date, products, selected variant/color/size,
    quantity, unit price, line totals, subtotal, shipping, grand total,
    payment method, and current status.
-   Never send on failed checkout, cart addition, or ordinary Admin
    status update.
-   Protect against duplicate confirmation sends for the same order.
-   SMTP failure must not roll back the order or make checkout appear
    unsuccessful.
-   Track delivery status/attempts and provide controlled retry behavior
    where appropriate.
-   Use order/customer data from backend/database, not client-supplied
    prices or order details.
-   Order Success UI must not claim the email was sent unless the
    backend confirms it.

**Implementation design note:** inspect the existing Order schema and
email service first. A durable outbox/delivery record written in the
same transaction as the order can make delivery recoverable after a
server restart. Add such a model only if justified; if a schema change
is needed, create a new migration and never reset the database. SMTP has
ambiguous timeout cases, so describe the implementation as
idempotent/duplicate-resistant rather than promising absolute
exactly-once delivery.

## 7. Phase 5 --- Integration, Regression, and Quality Testing

**Status: Pending final integrated verification.**

### 7.1 Backend test discovery

Inspect `backend/package.json` and list actual scripts. Do not invent
script names. Areas to cover: - Authentication and authorization. -
Email OTP and password recovery. - Product/catalog APIs. - Cart. -
Checkout and orders. - Admin APIs. - Reviews. - Notifications. -
Order-confirmation email. - Any existing regression suites.

The known scripts `test:reviews` and `test:notifications` were reported
PASS, but they must be rerun on the final integrated branch.

### 7.2 Frontend verification

Run the scripts actually defined in `frontend/package.json`. Previously
used commands include:

``` powershell
npm test
npm run build
```

Record exact output. Add focused tests for review and notification UI
where the current test setup makes them practical.

### 7.3 Role-based manual testing

  -----------------------------------------------------------------------
  Role/scenario                       Main checks
  ----------------------------------- -----------------------------------
  Guest                               Browse/search/filter products; view
                                      product detail and public reviews;
                                      protected routes remain
                                      inaccessible; cannot submit a
                                      review.

  CUSTOMER without purchase           Shopping/account flows; public
                                      reviews visible; review submission
                                      is rejected by backend with
                                      understandable UI feedback.

  CUSTOMER with order not DELIVERED   Order flows; review submission
                                      remains ineligible.

  CUSTOMER with DELIVERED order       Create review; verify
  containing product                  rating/comment; edit own review;
                                      delete own review; verify public
                                      aggregates update.

  ADMIN                               Dashboard, catalog,
                                      variants/images, categories/styles,
                                      orders, users, review moderation,
                                      notifications, read states, order
                                      navigation.
  -----------------------------------------------------------------------

### 7.4 End-to-end scenarios

1.  Register a new customer and complete email verification.
2.  Log in, browse catalog, select a product color and variant.
3.  Add to cart, change quantity, remove an item, and verify totals.
4.  Complete checkout and verify order, stock, notification, and
    order-success result.
5.  Verify order-confirmation email recipient/content/delivery state
    once implemented.
6.  Confirm failed checkout creates no order, does not deduct stock, and
    does not send confirmation email.
7.  Confirm repeated checkout requests do not create unintended
    duplicate orders/emails.
8.  Admin opens notification and navigates to the order detail.
9.  Admin updates order status; confirm no second order-confirmation
    email is sent.
10. For an eligible delivered order, customer submits a review.
11. Admin hides/restores/deletes a review and verify public
    list/aggregates.
12. Verify customer cannot access another customer's protected
    order/review data.

### 7.5 Responsive and quality audit

Check desktop and mobile layouts for: - UI consistency and typography. -
Navigation and route guards. - Loading, empty, success, and error
states. - Form validation and API error handling. - Image loading and
gallery behavior. - Overflow, tables, dialogs, and notification panel. -
Browser console errors and failed network requests. - Basic security and
environment-variable handling.

Do not perform broad refactoring without a reproducible reason.

## 8. Phase 6 --- Documentation and Handoff

**Status: Documentation drafts prepared; final update requires
integrated code and actual test results.**

The report package should contain:

### 8.1 Technical documentation

-   Project Overview and Objectives.
-   Functional and Non-functional Requirements.
-   Technology Stack.
-   System Architecture.
-   Database Design and ERD generated from the final Prisma schema.
-   API Documentation extracted from actual route definitions,
    validators, and response shapes.
-   Authentication and Authorization.
-   Customer and Admin feature descriptions.
-   Installation and Environment Configuration.
-   Run and Test instructions.

### 8.2 Testing documentation

-   Test Plan.
-   Test Cases with IDs, preconditions, steps, expected results, actual
    results, and status.
-   Automated Test Results with exact command output.
-   Manual Testing Checklist by role.
-   Responsive testing evidence.
-   Known Issues and Limitations.

Only mark PASS when there is a real test result or recorded manual
evidence. Distinguish Not Run, Blocked, Failed, and Passed.

### 8.3 User Guide

-   Registration, login, logout, and email verification.
-   Forgot password and password reset.
-   Product discovery and variant selection.
-   Cart and checkout.
-   Order history, detail, and cancellation.
-   Outfit Finder and saved outfits.
-   Product reviews and eligibility.
-   Admin product/catalog/order/user management.
-   Admin review moderation and notifications.

### 8.4 Git and teamwork

Known branches: - `main` - `develop` - `feature/backend` -
`feature/database` - `feature/frontend`

Safe finalization process: 1. Run `git status` and `git branch` in the
working repository. 2. Identify which branch contains each required
change. 3. Review commit history and diffs before integration. 4. Agree
on an integration branch with the team. 5. Merge only after reviewing
conflicts and running tests. 6. Do not delete branches as part of this
documentation task. 7. Tag or record the final submission commit only
after verification.

## 9. Suggested Work Order

1.  Inspect current frontend/backend package scripts and current
    route/API contracts.
2.  Implement Customer Reviews frontend.
3.  Implement Admin Review Moderation frontend.
4.  Implement Admin Notifications frontend.
5.  Inspect and implement order-confirmation email with safe delivery
    tracking.
6.  Run focused tests for each changed group.
7.  Run full backend/frontend regression suites and build.
8.  Complete role-based manual tests and desktop/mobile checks.
9.  Audit seed data, demo accounts, product images, variants, colors,
    sizes, prices, and stock without resetting data.
10. Generate final ERD/API documentation from source.
11. Finalize test report, user guide, known issues, and README.
12. Review Git integration and prepare final handoff.

## 10. Known Implementation Status

  -----------------------------------------------------------------------
  Area                    Status at time of       Evidence still required
                          writing                 
  ----------------------- ----------------------- -----------------------
  Phase 1 Architecture    Completed               Existing approved
                                                  design

  Phase 2 Database        Completed               Final Prisma
                                                  validation/migration
                                                  status

  Phase 3 Backend core    Completed previously    Final regression output

  Email OTP/Forgot        Implemented             Final automated/manual
  Password                                        verification

  Reviews Backend         PASS reported by user   Re-run on final branch

  Notifications Backend   PASS reported by user   Re-run on final branch

  Phase 4 Frontend core   Completed previously    Final regression output

  Product images by color Implemented             Final browser/data
                                                  audit

  Customer Reviews        Pending verification    Browser and focused
  Frontend                                        test evidence

  Admin Review Moderation Pending verification    Browser and focused
                                                  test evidence

  Admin Notifications     Pending verification    Browser and focused
  Frontend                                        test evidence

  Order-confirmation      Planned/pending         Delivery, failure, and
  email                                           duplicate tests

  Full integration        Pending                 Test logs and manual
  testing                                         checklist

  Final documentation     Drafted/in progress     Reconcile with final
                                                  code and results
  -----------------------------------------------------------------------

## 11. Conclusion

Aicolate is a full-stack fashion e-commerce project built with React,
Express, Prisma, and PostgreSQL. Its development has been divided into
architecture, database, backend, frontend, integration/testing, and
documentation phases.

The final report must describe the actual integrated codebase. Backend
test results already reported as PASS should be rerun on the final
branch. Remaining frontend integrations and order-confirmation email
must be verified before being described as completed. Any known issue or
limitation must be stated transparently.
