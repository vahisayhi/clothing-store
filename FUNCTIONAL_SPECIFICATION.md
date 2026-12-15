# Aicolate --- Functional Specification

## 1. Document Control

  -----------------------------------------------------------------------
  Item                                Description
  ----------------------------------- -----------------------------------
  Project                             Aicolate --- Fashion E-commerce

  Document                            Functional Specification

  System type                         Full-stack web application

  Currency                            VND

  Primary roles                       Guest, CUSTOMER, ADMIN

  Current document status             Scope baseline; final
                                      implementation status must be
                                      updated after integration testing
  -----------------------------------------------------------------------

This document describes the intended functional scope and known business
rules. It is not, by itself, evidence that every feature is implemented
or tested. The final acceptance report must link each requirement to
implementation and test evidence.

## 2. Project Overview

Aicolate is a fashion e-commerce application that supports product
discovery, variant selection, cart management, checkout, order tracking,
outfit recommendations, and product reviews. An administrative area
supports catalog, order, user, review, and notification management.

The UI direction is Contemporary / Premium Editorial, using Playfair
Display and DM Sans, with ivory, cream, beige, espresso, and ink tones.

**Excluded from this project phase:** AI/LLM integration, Ollama, Qwen,
chatbot features, paid AI APIs, and public deployment.

## 3. User Roles and Permissions

### 3.1 Guest

A guest is not authenticated.

Can: - View the home page. - Browse and search products. - Use supported
filters, sorting, and pagination. - Browse categories and styles. - View
product details, variants, images, and public reviews. - Register and
log in.

Cannot: - Access customer account data or customer-only operations. -
Access Admin pages or Admin APIs. - Submit, edit, or delete a customer
review.

### 3.2 CUSTOMER

An authenticated customer can: - Manage permitted profile information
and change password. - Verify email and recover a forgotten password. -
Browse products and select variants. - Add, update, and remove cart
items. - Checkout and view order success. - View their own order
history, order details, and status history. - Cancel an order when its
status permits. - Use Outfit Finder and replace recommended items. -
Save, view, and delete saved outfits. - View public product reviews. -
Create, edit, and delete their own review when eligible. - Receive an
order-confirmation email after successful checkout, once the email
feature is implemented and verified.

### 3.3 ADMIN

An administrator can: - Access the Admin Dashboard. - Manage products,
variants, and images. - Manage categories and styles. - View and manage
orders through valid status transitions. - View and manage users within
protected administrative rules. - Moderate product reviews. - View order
notifications and manage read states once frontend integration is
complete.

Authorization is enforced by the backend. Frontend route guards and
hidden controls are usability measures, not security boundaries.

## 4. Functional Requirements

Requirement statuses at the end of this document must be updated from
actual implementation and test evidence.

### 4.1 Authentication and Account Management

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-AUTH-01              Registration            Visitor can create an
                                                  account; new accounts
                                                  receive CUSTOMER role.

  FR-AUTH-02              Login/logout            Valid users can sign in
                                                  and sign out; session
                                                  uses an HttpOnly
                                                  cookie.

  FR-AUTH-03              Email verification      Email OTP is
                                                  time-limited and
                                                  protected by
                                                  attempt/resend limits.

  FR-AUTH-04              Forgot password         User can request a
                                                  time-limited password
                                                  reset through email.

  FR-AUTH-05              Profile                 Customer can
                                                  view/update permitted
                                                  profile fields.

  FR-AUTH-06              Change password         Customer can change
                                                  password after backend
                                                  validation.
  -----------------------------------------------------------------------

Known OTP policy: - Six-digit OTP. - HMAC-SHA256 protection with a
separate `OTP_SECRET`. - Five-minute validity. - Maximum five attempts
per code. - Maximum five sends per hour per email and purpose. -
Sixty-second resend cooldown. - Password-reset token validity of ten
minutes. - Token-version invalidation after password changes/resets.

The final implementation and environment configuration remain
authoritative.

### 4.2 Product Catalog

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-PROD-01              Product listing         Catalog displays
                                                  backend products with
                                                  pagination.

  FR-PROD-02              Search/filter/sort      User can use supported
                                                  query, category, style,
                                                  price, and sort
                                                  options.

  FR-PROD-03              Product detail          Product detail shows
                                                  product data, price,
                                                  variants, images, and
                                                  related products where
                                                  supported.

  FR-PROD-04              Variant selection       Selected
                                                  size/color/variant is
                                                  reflected in the chosen
                                                  purchase option.

  FR-PROD-05              Color-specific gallery  Gallery displays images
                                                  associated with the
                                                  selected color, falling
                                                  back to shared images
                                                  according to
                                                  implementation rules.
  -----------------------------------------------------------------------

### 4.3 Cart and Checkout

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-CART-01              Retrieve cart           Customer can view cart
                                                  items, variants,
                                                  quantities, and prices.

  FR-CART-02              Modify cart             Customer can add,
                                                  update, and remove
                                                  items; backend
                                                  validates availability.

  FR-CHECKOUT-01          Place order             Backend validates cart,
                                                  stock, prices, and
                                                  order data before
                                                  creating an order.

  FR-CHECKOUT-02          Shipping                Current rule: VND
                                                  30,000 shipping; free
                                                  shipping at VND
                                                  1,000,000 subtotal
                                                  threshold.

  FR-CHECKOUT-03          Inventory               Stock is deducted only
                                                  in successful checkout
                                                  transaction; cart does
                                                  not reserve stock.

  FR-CHECKOUT-04          Failure safety          Failed checkout must
                                                  not create a partial
                                                  order or incorrectly
                                                  deduct stock.
  -----------------------------------------------------------------------

### 4.4 Order Management

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-ORDER-01             Order history           Customer can view their
                                                  own orders.

  FR-ORDER-02             Order detail            Customer can view order
                                                  items and status
                                                  history for their own
                                                  order.

  FR-ORDER-03             Customer cancellation   Customer can cancel
                                                  only an order whose
                                                  status permits
                                                  cancellation; current
                                                  rule is PENDING only.

  FR-ORDER-04             Admin order management  Admin can view/manage
                                                  orders through
                                                  backend-permitted
                                                  status transitions.
  -----------------------------------------------------------------------

### 4.5 Outfit Finder and Saved Outfits

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-OUTFIT-01            Recommendations         Customer submits
                                                  supported criteria
                                                  (e.g. budget, item
                                                  type, style) and
                                                  receives
                                                  recommendations from
                                                  existing recommendation
                                                  logic.

  FR-OUTFIT-02            Replace item            Customer can request a
                                                  replacement item;
                                                  excluded product IDs
                                                  are honored where
                                                  supported.

  FR-OUTFIT-03            Save outfit             Customer can save an
                                                  outfit.

  FR-OUTFIT-04            Manage saved outfits    Customer can list,
                                                  view, and delete saved
                                                  outfits.

  FR-OUTFIT-05            Add outfit to cart      Supported outfit items
                                                  can be added through
                                                  the existing bulk cart
                                                  operation.
  -----------------------------------------------------------------------

This feature uses the project's existing deterministic recommendation
logic. It is not an AI feature.

### 4.6 Customer Product Reviews

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-REVIEW-01            Public review summary   Product page shows
                                                  average rating, total
                                                  visible review count,
                                                  and rating distribution
                                                  from 1--5 stars.

  FR-REVIEW-02            Public review list      Guest and Customer can
                                                  view visible reviews,
                                                  reviewer display name,
                                                  stars, comment, date,
                                                  and verified-purchase
                                                  indicator.

  FR-REVIEW-03            Pagination/load more    Review list supports
                                                  the pagination
                                                  mechanism exposed by
                                                  the API.

  FR-REVIEW-04            Eligibility             Customer can create a
                                                  review only if a
                                                  delivered order
                                                  contains the product;
                                                  backend is
                                                  authoritative.

  FR-REVIEW-05            Create review           Eligible customer
                                                  submits integer rating
                                                  1--5 and a required
                                                  comment (trimmed, max
                                                  1,000 characters).

  FR-REVIEW-06            Edit/delete own review  Customer can
                                                  edit/delete their own
                                                  review only.

  FR-REVIEW-07            Ineligible feedback     UI explains that the
                                                  customer is not
                                                  currently eligible; it
                                                  must not infer
                                                  eligibility as a
                                                  security decision.

  FR-REVIEW-08            Duplicate restriction   One review per
                                                  customer/product under
                                                  the backend uniqueness
                                                  rule.
  -----------------------------------------------------------------------

Backend review rules already reported as implemented: - Eligibility
requires a delivered order containing the reviewed product. - Rating is
an integer from 1 to 5. - Comment is required and limited to 1,000
characters after trimming. - Customer can manage only their own
review. - Hidden reviews are excluded from public results and rating
aggregates. - Admin moderation is supported by the backend.

**Frontend status:** Product Detail review summary/list/form and
customer ownership actions require final integration and browser
verification unless the final branch proves otherwise.

### 4.7 Admin Review Moderation

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-ADMIN-REVIEW-01      Review list             Admin can view review
                                                  records with product,
                                                  reviewer, rating,
                                                  comment, date, and
                                                  visibility status.

  FR-ADMIN-REVIEW-02      Filters                 Admin can filter by
                                                  rating and visibility
                                                  status; search is
                                                  included only if
                                                  supported by the API.

  FR-ADMIN-REVIEW-03      Pagination              Admin list follows
                                                  backend pagination.

  FR-ADMIN-REVIEW-04      Hide/restore            Admin can hide or
                                                  restore a review.

  FR-ADMIN-REVIEW-05      Delete                  Admin can delete a
                                                  review after explicit
                                                  confirmation.
  -----------------------------------------------------------------------

**Frontend status:** Admin moderation interface requires final
integration and verification. Do not assume search exists unless
confirmed by the API contract.

### 4.8 Admin Notifications

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-NOTI-01              Notification creation   Backend creates the
                                                  order notification
                                                  after successful
                                                  checkout.

  FR-NOTI-02              Notification content    Notification includes
                                                  order and item details,
                                                  selected
                                                  variant/color/size,
                                                  quantities, and
                                                  stock-after snapshot.

  FR-NOTI-03              Unread count/list       Admin UI displays
                                                  unread count and a
                                                  paginated notification
                                                  list.

  FR-NOTI-04              Read state              Admin can mark one
                                                  notification or all
                                                  notifications as read.

  FR-NOTI-05              Order navigation        Clicking a notification
                                                  opens its related Admin
                                                  Order Detail page.

  FR-NOTI-06              Polling                 Simple polling may
                                                  refresh unread
                                                  count/list if needed;
                                                  no WebSocket
                                                  requirement.
  -----------------------------------------------------------------------

Known backend behavior: - One notification is associated with an
order. - Stock-after values are historical snapshots, not recalculated
from current stock. - Read state is global across administrators in the
current implementation. - Backend test suite was reported PASS by the
user.

**Frontend status:** Notification bell, panel/page, unread count, read
actions, and order navigation require final integration and
verification.

### 4.9 Customer Order-Confirmation Email

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-EMAIL-ORDER-01       Send confirmation       Send an email to the
                                                  customer's registered
                                                  email after a
                                                  successful order
                                                  transaction commits.

  FR-EMAIL-ORDER-02       Email content           Include order
                                                  number/date, products,
                                                  variant/color/size,
                                                  quantity, unit price,
                                                  line totals, subtotal,
                                                  shipping fee, grand
                                                  total, payment method,
                                                  and current status.

  FR-EMAIL-ORDER-03       Existing mail           Reuse the existing
                          infrastructure          Nodemailer/Gmail SMTP
                                                  service used by OTP and
                                                  password recovery.

  FR-EMAIL-ORDER-04       Failure isolation       SMTP failure must not
                                                  roll back or make a
                                                  committed order appear
                                                  to have failed.

  FR-EMAIL-ORDER-05       Duplicate protection    Repeated checkout
                                                  requests must not cause
                                                  unintended duplicate
                                                  confirmation emails.

  FR-EMAIL-ORDER-06       No unrelated triggers   Do not send on cart
                                                  addition, failed
                                                  checkout, or routine
                                                  Admin order-status
                                                  updates.

  FR-EMAIL-ORDER-07       Delivery state          Track send
                                                  status/attempts
                                                  sufficiently to support
                                                  truthful UI feedback
                                                  and controlled retry.
  -----------------------------------------------------------------------

Design constraints: - Send only after database transaction commit. - Do
not perform SMTP delivery inside the database transaction. - Use trusted
order/customer data from the backend/database, not client-supplied
prices or order details. - Consider a durable outbox/delivery record
with a unique order association if justified by the existing schema and
project scale. - Acknowledge that SMTP cannot guarantee mathematically
exactly-once delivery in every timeout scenario; implement idempotent
tracking and safe retry behavior. - The Order Success UI must not claim
an email was sent unless the backend reports a confirmed result.

**Status:** Planned for this completion phase; implementation and tests
are pending until evidence is supplied.

### 4.10 Admin Catalog and User Management

  -----------------------------------------------------------------------
  ID                      Requirement             Acceptance expectation
  ----------------------- ----------------------- -----------------------
  FR-ADMIN-01             Dashboard               Admin can access
                                                  dashboard summary data.

  FR-ADMIN-02             Product management      Admin can
                                                  create/view/update
                                                  products and manage
                                                  variants/images
                                                  according to API
                                                  permissions.

  FR-ADMIN-03             Category/style          Admin can manage
                          management              categories and styles.

  FR-ADMIN-04             User management         Admin can view/manage
                                                  users within
                                                  authorization rules.

  FR-ADMIN-05             Privilege protection    Backend prevents
                                                  unauthorized privilege
                                                  escalation and protects
                                                  the last administrator.
  -----------------------------------------------------------------------

## 5. Non-functional Requirements

-   **Security:** Password hashing, HttpOnly cookie authentication,
    backend role checks, input validation, and protected administrative
    operations.
-   **Data integrity:** Foreign keys, unique constraints, check
    constraints, and transactions where appropriate.
-   **Inventory consistency:** Checkout and cancellation must preserve
    stock correctness.
-   **Reliability:** Controlled API errors; SMTP failures must not
    invalidate committed orders.
-   **Usability:** Clear loading, empty, success, and error states.
-   **Responsive design:** Usable layouts on desktop and mobile.
-   **Maintainability:** Reusable frontend components, API service
    layer, modular backend, and Prisma data access.
-   **Privacy:** Customers can access only their own protected
    account/order/review data; Admin access is role-controlled.
-   **Configuration safety:** Secrets and credentials are supplied
    through environment variables and excluded from Git.

## 6. Core Business Rules

  -----------------------------------------------------------------------
  Area                                Rule
  ----------------------------------- -----------------------------------
  Roles                               CUSTOMER and ADMIN

  Registration                        New registration is CUSTOMER

  Session                             JWT in HttpOnly cookie

  Password                            Hashed; plaintext password is not
                                      available to Admin

  Product availability                Backend controls active
                                      product/variant availability

  Cart                                Does not reserve stock

  Checkout                            Stock deduction occurs in
                                      successful transaction

  Shipping                            VND 30,000; free at VND 1,000,000
                                      subtotal threshold

  Cancellation                        Customer cancellation only while
                                      PENDING

  Reviews                             One review per customer/product

  Review eligibility                  Delivered order must contain
                                      reviewed product

  Hidden reviews                      Excluded from public list and
                                      rating aggregates

  Notifications                       One per order; stock-after values
                                      are snapshots

  Order email                         After commit; SMTP failure does not
                                      invalidate order; no resend on
                                      status update
  -----------------------------------------------------------------------

## 7. Conceptual Database Design / ERD Overview

The following is a conceptual relationship overview, not a substitute
for the final Prisma schema. Exact field names, optionality, delete
behavior, and cardinalities must be confirmed from `schema.prisma`.

``` text
User
 ├── Cart ── CartItem ── ProductVariant ── Product
 ├── Order ── OrderItem ── Product / ProductVariant
 │          └── OrderStatusHistory
 ├── Review ── Product
 ├── SavedOutfit ── SavedOutfitItem ── Product / ProductVariant
 └── OtpCode

Product
 ├── ProductVariant
 ├── ProductImage
 └── ProductStyle ── Style

Category
 └── Product

Order
 └── Notification

Order
 └── OrderEmailDelivery (proposed only if added by final implementation)
```

Important notes: - `ProductImage.color` is optional; null represents a
shared image, while a populated value associates the image with a
color. - `ProductStyle` represents the many-to-many relationship between
products and styles. - `OrderEmailDelivery` is a proposed conceptual
component only. Do not document it as an existing table unless the final
implementation adds it. - Use the final Prisma schema to generate the
formal ERD and verify every relation before submission.

## 8. API Documentation Scope

The API is organized under `/api`. The exact route list and
request/response schemas must be exported from or checked against the
final Express routes, validators, and controllers. Do not invent
endpoint paths or payload properties.

Known API operations from the implementation history include:

  ----------------------------------------------------------------------------
  Domain                  Known operation              Notes
  ----------------------- ---------------------------- -----------------------
  Authentication          `GET /auth/me`               Restore current
                                                       authenticated user

  Cart                    `GET /cart`                  Retrieve current cart

  Cart                    `POST /cart/items`           Add item

  Cart                    `PATCH /cart/items/:id`      Update cart item

  Cart                    `DELETE /cart/items/:id`     Remove cart item

  Cart                    `POST /cart/items/bulk`      Add supported outfit
                                                       items in bulk

  Checkout/orders         `POST /orders`               Create order from cart

  Orders                  `GET /orders?page&limit`     Customer order list

  Orders                  `GET /orders/:id`            Order detail

  Orders                  `PATCH /orders/:id/cancel`   Customer cancellation
                                                       subject to status rule

  Customer                `PATCH /users/me`            Update permitted
                                                       profile data

  Customer                `PATCH /users/me/password`   Change password
  ----------------------------------------------------------------------------

Reviews, Admin review moderation, Notifications, OTP, Admin catalog, and
order-email route details must be copied from the actual final route
definitions. Some email behavior may be an internal backend side effect
rather than a public API endpoint.

Known response conventions: - Success:
`{ success: true, data, meta? }` - Error:
`{ success: false, error: { code, message, details? } }` - The frontend
Axios client unwraps responses to the project's client-side shape. -
Exact pagination metadata and error codes must be confirmed from source.

## 9. Authentication and Authorization

-   JWT is stored in an HttpOnly cookie named `token` in the known
    implementation.
-   Cookie policy includes SameSite=Lax; Secure is enabled in production
    according to configuration.
-   Backend re-checks user status and role; frontend guards do not
    replace backend authorization.
-   Passwords are hashed with bcryptjs.
-   Customer and Admin routes are separated.
-   New registration is always CUSTOMER.
-   Admin operations must be protected against unauthorized access.
-   Password changes/resets increment token version in the known design
    to invalidate prior sessions.

## 10. Acceptance Criteria

The project is ready for final submission only when: 1. Final integrated
branch installs and runs using documented steps. 2. Database schema
validates and migrations are in the expected state. 3. Customer
registration, login, OTP, password recovery, and profile flows work. 4.
Catalog, search/filter/sort/pagination, variant selection, and color
gallery work. 5. Cart, checkout, order success, history, details, and
cancellation work. 6. Outfit Finder and saved outfit flows work. 7.
Public reviews and eligible customer review management work end-to-end.
8. Admin review moderation works end-to-end. 9. Admin notifications and
read-state/navigation work end-to-end. 10. Order-confirmation email
behaves correctly for success, failure, duplicate request, and SMTP
outage cases. 11. Backend tests, frontend tests, and frontend build are
run with actual outputs recorded. 12. Manual tests cover Guest,
ineligible Customer, Customer with undelivered order, eligible reviewer,
and Admin. 13. Desktop and mobile layouts are checked. 14. Known issues
and limitations are disclosed.

## 11. Requirement Status Register

  -----------------------------------------------------------------------
  Requirement group                   Status at document creation
  ----------------------------------- -----------------------------------
  Architecture and database           Completed previously; final
                                      validation required

  Backend core                        Completed previously

  Reviews Backend                     PASS --- user reported all
                                      `test:reviews` tests passing

  Notifications Backend               PASS --- user reported all
                                      `test:notifications` tests passing

  Frontend core modules 4.1--4.6      Completed and manually tested in
                                      earlier phase

  Product images by color             Implemented; final content audit
                                      required

  Customer Reviews Frontend           Pending final
                                      integration/verification

  Admin Review Moderation Frontend    Pending final
                                      integration/verification

  Admin Notifications Frontend        Pending final
                                      integration/verification

  Order-confirmation email            Planned; pending
                                      implementation/verification

  Full regression and end-to-end      Pending
  tests                               

  Final API/ERD accuracy review       Pending source-code inspection

  Final user and technical            In preparation
  documentation                       
  -----------------------------------------------------------------------

Update this register only when code and test evidence are available.
