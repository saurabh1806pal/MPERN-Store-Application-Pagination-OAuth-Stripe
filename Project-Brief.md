# MPERN Store Application --- Project Brief

> **Source of truth:** This brief was prepared by inspecting the
> uploaded project ZIP. It documents the implementation visible in that
> archive. Environment files and secret values are intentionally
> excluded. Where a feature is suggested by a dependency or frontend
> page but not fully implemented in the inspected source, it is labelled
> accordingly.

## 1. Project Overview

MPERN Store is a full-stack e-commerce application built with a
React/Vite frontend and a Node.js/Express backend. It combines MongoDB
product and inventory data with PostgreSQL transactional data accessed
through Prisma. It supports customer accounts, Google sign-in, product
discovery, cart and order workflows, Razorpay payments, administrative
operations, and payment/refund reconciliation.

### Architecture at a glance

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend                React, Vite, React      Storefront, customer
                          Router, Context API     account, cart,
                                                  checkout, order pages
                                                  and admin screens

  Backend                 Node.js, Express 5      REST API,
                                                  authentication,
                                                  business rules, payment
                                                  integration

  Relational database     PostgreSQL + Prisma     Users, carts, orders,
                          ORM/adapter             payment records,
                                                  refunds and webhook
                                                  events

  Document database       MongoDB + Mongoose      Product catalogue,
                                                  product content and
                                                  inventory quantity

  Authentication          JWT, HttpOnly cookies,  Local login and Google
                          Passport Google OAuth   sign-in
                          2.0                     

  Payments                Razorpay                Order creation, payment
                                                  verification, webhooks
                                                  and refund/payment
                                                  reconciliation

  Email                   Nodemailer with SMTP    Email-verification
                          configuration           messages

  Media                   Cloudinary              Product image upload,
                                                  replacement and
                                                  deletion

  Deployment              Vercel (frontend),      Hosting and
                          Docker/Render           containerized backend
                          configuration (backend) deployment
  -----------------------------------------------------------------------

### Important data-design note

The code deliberately uses two databases: PostgreSQL is accessed through
Prisma for user/cart/order/payment-related records, while MongoDB is
accessed through Mongoose for product catalogue and stock data. Cart
items refer to MongoDB product IDs while the cart itself is stored in
PostgreSQL.

------------------------------------------------------------------------

## 2. Features --- Categorized by Project Area

### 2.1 Authentication and Authorization

-   **Customer registration:** Creates a customer account using the
    registration controller and Prisma user model.
-   **Email verification:** Generates a cryptographically random
    verification token, stores its SHA-256 hash and expiry, and sends a
    verification link by email.
-   **Token expiry:** Verification tokens are configured to expire after
    15 minutes.
-   **Password hashing:** `bcryptjs` is included for password hashing
    and login verification.
-   **JWT authentication:** Login issues a JWT used to identify the
    authenticated user.
-   **HttpOnly cookie authentication:** The access token is stored in an
    `HttpOnly` cookie rather than being read directly by frontend
    JavaScript.
-   **JWT claim validation:** The authentication middleware verifies the
    token using the configured secret, issuer (`mpern-store`) and
    audience (`mpern-store-client`).
-   **Current-user lookup:** Each protected request checks the user's
    current account and role in PostgreSQL.
-   **Account activation check:** Deactivated accounts are rejected and
    their access cookie is cleared.
-   **Google sign-in:** Passport Google OAuth 2.0 requests the user's
    profile and email.
-   **Verified Google email requirement:** Google sign-in rejects
    missing or unverified email addresses.
-   **Existing-account handling:** The Google strategy checks Google ID
    and email before creating a new account; an existing email account
    is not silently linked.
-   **Logout:** The authenticated logout endpoint clears the
    access-token cookie.
-   **Role-based authorization:** `authorizeRole()` checks current
    database role and supports protected role-specific routes.
-   **Admin-only access:** Administrative endpoints and
    product-management operations require an authenticated `ADMIN` user.
-   **Frontend route guards:** Protected and public-only route
    components control access to frontend route groups.

### 2.2 Product Catalogue and Product Management

-   **Public product listing:** Retrieves products from MongoDB.
-   **Product detail:** Retrieves an individual product by its
    identifier.
-   **Pagination, filtering and sorting:** The product-list controller
    is the implementation point for listing/query options; see its query
    parameters and response in `productController.js`.
-   **Product creation:** Admin-only product creation.
-   **Product content editing:** Admin can update product information
    such as descriptions, highlights and specifications.
-   **Product deletion:** Admin-only product deletion.
-   **Multiple product images:** Upload endpoint accepts up to five
    images in one request.
-   **Single-image replacement:** An existing product image can be
    replaced.
-   **Image deletion:** A selected image can be removed.
-   **Image reordering:** Product image order can be updated.
-   **Primary-image metadata:** Product image records include
    `isPrimary`, `alt`, URL and Cloudinary public ID fields.
-   **Image validation:** JPEG, PNG and WebP are accepted; uploads are
    limited to 5 MB per file and five files per multi-upload request.
    Actual file signatures are checked with `file-type`.
-   **Cloud media storage:** Images are uploaded to Cloudinary under
    `mpern-store/products`; public IDs are retained for later deletion.

### 2.3 Cart Management

-   **Authenticated cart:** All cart endpoints require a valid user
    session.
-   **Automatic cart creation:** A cart is created when a user requests
    one and none exists.
-   **Add to cart:** Adds a product and quantity to the user's cart.
-   **Update cart quantity:** Updates the quantity of an existing cart
    item.
-   **Remove cart item:** Removes a selected item.
-   **Clear cart:** Removes all items from the user's cart.
-   **Product enrichment:** Cart responses join PostgreSQL cart-item
    references with MongoDB product documents.
-   **Stock awareness:** Cart details include available stock,
    availability, sufficient-stock status and stock classification.
-   **Low-stock threshold:** The helper classifies stock of 10 or fewer
    units as low stock.
-   **Unavailable products:** Items whose product is missing or
    unavailable remain visible in the cart response and are not included
    in subtotal.
-   **Cart totals:** Calculates item count and subtotal from available
    products.

### 2.4 Orders and Order Lifecycle

-   **Order creation:** Authenticated customers can create an order from
    their cart.
-   **Order history:** Customers can retrieve their own orders.
-   **Order details:** Customers can retrieve an individual order
    subject to ownership checks in the controller.
-   **Order cancellation:** Customers can request cancellation through
    the cancellation endpoint.
-   **Admin order listing:** Admins can retrieve all orders.
-   **Admin order detail:** Admins can retrieve an individual order.
-   **Order status management:** Admins can update order status.
-   **Order/payment state separation:** The data model tracks order
    status separately from payment status.
-   **Stock/order consistency:** Order-controller logic is responsible
    for the order workflow and inventory-related checks; consult the
    controller for exact transition rules.

### 2.5 Payment Gateway Integration --- Razorpay

-   **Razorpay SDK configuration:** The backend initializes Razorpay
    using environment-provided key ID and secret.
-   **Razorpay order creation:** Authenticated customers can request a
    gateway order for an application order.
-   **Payment verification:** The backend verifies payment
    details/signature before accepting the client-side payment result.
-   **Webhook endpoint:** Razorpay can notify the backend through
    `/api/payments/webhook`.
-   **Raw-body webhook handling:** The webhook route is registered
    before JSON body parsing so signature verification can use the raw
    request body.
-   **Webhook event persistence:** PostgreSQL includes a `WebhookEvent`
    model/table migration for tracking gateway webhook events.
-   **Payment status synchronization:** Gateway results are reflected in
    the application's order/payment records.
-   **Idempotency safeguards:** The payment and webhook flow uses
    persisted identifiers/event records and guarded database updates to
    avoid applying the same gateway result repeatedly. Review the
    controller's event handling and unique constraints for the exact
    idempotency key and duplicate-response behavior.
-   **Payment state tracking:** Order records include Razorpay
    order/payment identifiers and payment status.
-   **Refund tracking:** The schema includes refund records with
    Razorpay refund/payment identifiers, amount, currency, status,
    request key and processing timestamp.
-   **Partial and full refund states:** Reconciliation maps processed
    refund totals to `PARTIALLY_REFUNDED` or `REFUNDED` when applicable.

### 2.6 Payment and Refund Reconciliation

-   **Scheduled reconciliation:** `node-cron` schedules reconciliation
    with `0 */3 * * *`, i.e. at minute 0 every three hours.
-   **Manual reconciliation:** Admins can trigger reconciliation through
    `POST /api/admin/payments/reconcile`.
-   **Payment reconciliation:** The service fetches payment attempts for
    pending Razorpay orders and looks for captured payments.
-   **Failed-payment handling:** An order is marked payment-failed only
    when payment attempts exist and all attempts are failed.
-   **Amount/currency validation:** Captured payment amount and currency
    are checked against the application order.
-   **Multiple-capture protection:** More than one captured payment for
    an order is flagged for review.
-   **Existing-payment protection:** A different payment ID already
    stored on the order is not overwritten.
-   **Conditional updates:** Database updates use guarded conditions to
    avoid overwriting a record that changed concurrently.
-   **Cancelled-order handling:** Reconciliation considers pending and
    cancelled orders; a cancelled order remains cancelled even if a
    captured payment is discovered.
-   **Refund reconciliation:** The service fetches refunds in pages,
    validates payment ID, amount and currency, maps gateway refund
    states, upserts refund records and updates the order payment state.
-   **Operational outcomes:** Results distinguish updated,
    already-updated, unchanged, review-required and error cases.
-   **Dry-run support in service layer:** Reconciliation service
    functions default to `dryRun: true` when called without an explicit
    value; the scheduled job and admin manual endpoint call with
    `dryRun: false` to apply updates.

### 2.7 Admin Dashboard and Operations

-   **Admin dashboard:** Aggregates customer, product, inventory, order,
    payment and refund information.
-   **Date-range dashboard filters:** Supports `today`, `7d`, `30d`,
    `thisMonth` and `all`; defaults to `30d`.
-   **Inventory summary:** Counts in-stock, low-stock and out-of-stock
    products.
-   **Order/payment breakdowns:** Groups orders by order status and
    payment status.
-   **Refund breakdown:** Groups refund records by refund status.
-   **Customer management:** Lists users, retrieves an individual user
    and changes customer activation status.
-   **Account deactivation:** Admin can deactivate/reactivate customer
    accounts; authentication middleware enforces the active flag on
    later requests.
-   **Order operations:** Admin can list orders, view order details and
    update order status.
-   **Manual reconciliation control:** Admin can run payment/refund
    reconciliation.

### 2.8 Frontend Application

-   **Storefront:** Home, product listing and product detail screens.
-   **Account flows:** Registration, login, email-verification and
    check-email screens.
-   **Customer profile:** Profile page.
-   **Cart and checkout:** Cart and checkout screens.
-   **Orders:** My Orders and Order Details screens.
-   **Admin area:** Dashboard, products, create/edit product, customers,
    customer details, stock management, orders and order details.
-   **Shared state:** Dedicated React Context providers exist for
    authentication, products, cart, orders and payments.
-   **API layer:** A centralized Axios/API service is used by frontend
    features.
-   **Routing:** React Router route configuration includes protected
    routes and public-only routes.
-   **Fallback route:** A Not Found page handles unmatched frontend
    paths.

------------------------------------------------------------------------

## 3. External Services, Platforms and Libraries

  -----------------------------------------------------------------------
  Service / technology                Purpose in this project
  ----------------------------------- -----------------------------------
  **Google OAuth 2.0**                Allows users to authenticate using
                                      their Google account through
                                      Passport's Google OAuth 2.0
                                      strategy.

  **Passport.js**                     Handles the OAuth authentication
                                      flow and delegates Google profile
                                      processing to the configured
                                      strategy.

  **Razorpay**                        Payment gateway used to create
                                      gateway orders, verify payments,
                                      receive webhooks and fetch
                                      payment/refund status during
                                      reconciliation.

  **Nodemailer**                      Sends transactional email using the
                                      SMTP host, port and credentials
                                      configured in environment
                                      variables.

  **Brevo SMTP**                      The project is configured to use a
                                      generic SMTP transport through
                                      Nodemailer. Brevo can serve as that
                                      SMTP provider when its SMTP host
                                      and credentials are supplied; the
                                      source code does not hard-code or
                                      independently identify Brevo.

  **Cloudinary**                      Stores product images and supports
                                      upload and deletion using
                                      Cloudinary public IDs.

  **PostgreSQL**                      Relational database for users,
                                      carts, orders, payments, refunds
                                      and webhook event records.

  **Prisma ORM**                      Provides typed database access,
                                      schema and migration management for
                                      PostgreSQL.

  **Prisma PostgreSQL driver adapter  Connects Prisma Client to
  (`@prisma/adapter-pg`)**            PostgreSQL through the `pg` driver
                                      adapter.

  **MongoDB**                         Document database holding product
                                      catalogue and stock data.

  **Mongoose**                        Defines and queries the MongoDB
                                      Product model.

  **Vercel**                          Frontend deployment platform; the
                                      client contains a `vercel.json`
                                      configuration file.

  **Docker**                          Packages the backend and its
                                      runtime dependencies into a
                                      container image.

  **Render**                          Backend hosting platform used in
                                      the deployment workflow discussed
                                      for this project; the archive
                                      contains a Dockerfile and Compose
                                      configuration, not Render account
                                      configuration.

  **GitHub**                          Source repository and deployment
                                      source; CI workflow configuration
                                      is not present in this ZIP.

  **Node Cron (`node-cron`)**         Schedules payment/refund
                                      reconciliation every three hours.

  **JWT (`jsonwebtoken`)**            Signs and verifies the access token
                                      used by protected backend
                                      endpoints.

  **bcryptjs**                        Password hashing and password
                                      comparison support.

  **Zod**                             Validation library included in
                                      backend dependencies; inspect
                                      validator usage for the exact
                                      request schemas.

  **Multer**                          Receives multipart image uploads in
                                      memory before validation and
                                      Cloudinary upload.

  **file-type**                       Detects actual uploaded file type
                                      from its buffer rather than
                                      trusting only the supplied MIME
                                      type.

  **Express Session**                 Holds temporary OAuth
                                      state-validation session data; it
                                      is separate from the application's
                                      JWT cookie authentication.

  **CORS**                            Restricts browser API access to the
                                      configured frontend origin and
                                      allows credentialed requests.

  **Cookie Parser**                   Makes request cookies available to
                                      authentication middleware.

  **React**                           Frontend UI library.

  **Vite**                            Frontend development server and
                                      build tool.

  **React Router**                    Client-side navigation and route
                                      protection.

  **Axios**                           HTTP client used by the frontend
                                      API service.
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 4. Backend API Reference

All endpoints below are registered by the backend source in this
archive. Unless stated otherwise, request and response bodies are JSON.
`:id` and `:imageId` are path parameters.

### 4.1 Health

  ------------------------------------------------------------------------
  Method            Endpoint           Access            Function
  ----------------- ------------------ ----------------- -----------------
  GET               `/api/health`      Public            Returns a basic
                                                         server-running
                                                         health response.

  GET               `/api/health/db`   Public            Checks PostgreSQL
                                                         with a query and
                                                         MongoDB
                                                         connection state;
                                                         returns 200 when
                                                         both are
                                                         connected,
                                                         otherwise 503.
  ------------------------------------------------------------------------

### 4.2 Authentication --- `/api/auth`

  -----------------------------------------------------------------------------------
  Method            Endpoint                      Access            Function
  ----------------- ----------------------------- ----------------- -----------------
  POST              `/api/auth/register`          Public            Registers a new
                                                                    customer account
                                                                    and initiates
                                                                    email
                                                                    verification.

  GET               `/api/auth/verify-email`      Public            Verifies the
                                                                    email using the
                                                                    token supplied in
                                                                    the query string.

  POST              `/api/auth/login`             Public            Authenticates a
                                                                    user and
                                                                    establishes the
                                                                    JWT cookie.

  GET               `/api/auth/me`                Authenticated     Returns the
                                                                    currently
                                                                    authenticated
                                                                    user's
                                                                    information.

  POST              `/api/auth/logout`            Authenticated     Logs out by
                                                                    clearing the
                                                                    access-token
                                                                    cookie.

  GET               `/api/auth/google`            Public            Starts Google
                                                                    OAuth sign-in,
                                                                    requesting
                                                                    profile and email
                                                                    scopes.

  GET               `/api/auth/google/callback`   OAuth callback    Processes
                                                                    Google's
                                                                    callback,
                                                                    validates the
                                                                    user and
                                                                    redirects through
                                                                    the Google login
                                                                    callback
                                                                    controller.
  -----------------------------------------------------------------------------------

### 4.3 Products --- `/api/products`

  ---------------------------------------------------------------------------------------------------
  Method            Endpoint                              Access            Function
  ----------------- ------------------------------------- ----------------- -------------------------
  GET               `/api/products`                       Public            Lists products;
                                                                            query/filter/pagination
                                                                            behavior is implemented
                                                                            in `getProducts`.

  GET               `/api/products/:id`                   Public            Retrieves a product by
                                                                            ID.

  POST              `/api/products`                       Admin             Creates a product.

  POST              `/api/products/:id/images`            Admin             Uploads up to five
                                                                            validated product images.

  DELETE            `/api/products/:id/images/:imageId`   Admin             Deletes a selected
                                                                            product image.

  PUT               `/api/products/:id/images/:imageId`   Admin             Replaces a selected
                                                                            product image with a
                                                                            validated upload.

  PATCH             `/api/products/:id/images/reorder`    Admin             Changes the order of
                                                                            product images.

  PATCH             `/api/products/:id`                   Admin             Updates product content.

  DELETE            `/api/products/:id`                   Admin             Deletes a product.
  ---------------------------------------------------------------------------------------------------

### 4.4 Cart --- `/api/cart`

All cart routes require authentication.

  -----------------------------------------------------------------------------
  Method            Endpoint                Access            Function
  ----------------- ----------------------- ----------------- -----------------
  GET               `/api/cart`             Authenticated     Retrieves the
                                                              current user's
                                                              cart with
                                                              product, stock
                                                              and total
                                                              information.

  POST              `/api/cart/items`       Authenticated     Adds a product to
                                                              the cart.

  PATCH             `/api/cart/items/:id`   Authenticated     Updates the
                                                              quantity of a
                                                              cart item.

  DELETE            `/api/cart/items/:id`   Authenticated     Removes a cart
                                                              item.

  DELETE            `/api/cart`             Authenticated     Clears the cart.
  -----------------------------------------------------------------------------

### 4.5 Orders --- `/api/orders`

  --------------------------------------------------------------------------------
  Method            Endpoint                   Access            Function
  ----------------- -------------------------- ----------------- -----------------
  POST              `/api/orders`              Authenticated     Creates an order
                                                                 for the current
                                                                 user.

  GET               `/api/orders`              Authenticated     Retrieves the
                                                                 current user's
                                                                 order history.

  GET               `/api/orders/:id`          Authenticated     Retrieves an
                                                                 order by ID,
                                                                 subject to
                                                                 controller
                                                                 ownership checks.

  PATCH             `/api/orders/:id/cancel`   Authenticated     Requests
                                                                 cancellation of
                                                                 the specified
                                                                 order.
  --------------------------------------------------------------------------------

### 4.6 Payments --- `/api/payments`

All payment routes require authentication.

  -------------------------------------------------------------------------------------
  Method            Endpoint                       Access            Function
  ----------------- ------------------------------ ----------------- ------------------
  POST              `/api/payments/create-order`   Authenticated     Creates a Razorpay
                                                                     payment order for
                                                                     the application
                                                                     order.

  POST              `/api/payments/verify`         Authenticated     Verifies the
                                                                     Razorpay payment
                                                                     result/signature
                                                                     and updates
                                                                     payment state.

  POST              `/api/payments/webhook`        Razorpay webhook  Receives Razorpay
                                                                     webhook events
                                                                     using a raw JSON
                                                                     request body for
                                                                     signature/event
                                                                     processing.
  -------------------------------------------------------------------------------------

### 4.7 Admin --- `/api/admin`

Every route in this group first requires JWT authentication and the
`ADMIN` role.

  -----------------------------------------------------------------------------------------
  Method            Endpoint                          Access            Function
  ----------------- --------------------------------- ----------------- -------------------
  GET               `/api/admin/dashboard`            Admin             Returns dashboard
                                                                        metrics; optional
                                                                        `period` values are
                                                                        `today`, `7d`,
                                                                        `30d`, `thisMonth`
                                                                        or `all`.

  GET               `/api/admin/users`                Admin             Lists
                                                                        users/customers.

  GET               `/api/admin/users/:id`            Admin             Retrieves an
                                                                        individual
                                                                        user's/customer's
                                                                        details.

  PATCH             `/api/admin/users/:id/status`     Admin             Activates or
                                                                        deactivates a
                                                                        customer using the
                                                                        `isActive` boolean.

  GET               `/api/admin/orders`               Admin             Lists all orders.

  GET               `/api/admin/orders/:id`           Admin             Retrieves an
                                                                        individual order
                                                                        for administration.

  PATCH             `/api/admin/orders/:id/status`    Admin             Updates an order's
                                                                        status.

  POST              `/api/admin/payments/reconcile`   Admin             Runs payment and
                                                                        refund
                                                                        reconciliation
                                                                        immediately,
                                                                        applying eligible
                                                                        updates.
  -----------------------------------------------------------------------------------------

**API inventory note:** The source also defines an `updatePaymentStatus`
controller function, but its route is commented out in `adminRoutes.js`;
it is therefore not listed as an active API endpoint. The webhook is
registered directly in `app.js`, rather than inside `paymentRoutes.js`.

------------------------------------------------------------------------

## 5. File-by-File Guide

Descriptions below focus on the purpose and important responsibility of
each application source/configuration file in the archive. Generated
Prisma client files, dependency folders, build output, binary assets and
IDE/agent reference material are not expanded individually.

### 5.1 Backend --- Entry Points and Configuration

  -----------------------------------------------------------------------
  File                                Purpose and important function
  ----------------------------------- -----------------------------------
  `server/server.js`                  Backend startup entry point.
                                      Connects PostgreSQL and MongoDB
                                      before opening the Express
                                      listener, then starts the
                                      three-hour payment reconciliation
                                      cron job.

  `server/app.js`                     Configures Express, CORS, raw
                                      Razorpay webhook parsing,
                                      JSON/cookie middleware, OAuth
                                      session and Passport. Registers
                                      health checks and all API route
                                      groups.

  `server/package.json`               Defines backend dependencies and
                                      scripts, including `start`, `dev`,
                                      Prisma generation through
                                      `postinstall`, and database
                                      migration deployment.

  `server/package-lock.json`          Locks exact backend dependency
                                      versions so local, CI and Docker
                                      installations can reproduce the
                                      dependency tree consistently.

  `server/Dockerfile`                 Defines the backend container image
                                      build and runtime command. It is
                                      the build recipe used by
                                      Docker-based backend deployment.

  `server/.dockerignore`              Excludes local dependencies,
                                      environment files, generated/noisy
                                      files and Git metadata from the
                                      Docker build context.

  `server/compose.yaml`               Defines the local Compose service
                                      for building and running the
                                      backend container, mapping host
                                      port 5052 to container port 5050
                                      and loading the local environment
                                      file.

  `server/prisma7.config.ts`          Configures Prisma's schema path,
                                      migration directory and PostgreSQL
                                      connection URL sourced from the
                                      environment.

  `server/config/prisma.js`           Creates the reusable Prisma Client
                                      with the PostgreSQL driver adapter
                                      and connection timeout/pool
                                      settings.

  `server/config/mongo.js`            Exposes `connectMongo()`, which
                                      establishes the Mongoose connection
                                      using `MONGODB_URI` and fails
                                      startup if connection fails.

  `server/config/passport.js`         Configures Google OAuth 2.0,
                                      validates the Google email, checks
                                      existing Google/email accounts and
                                      creates a new Google-authenticated
                                      user when appropriate.

  `server/config/razorpay.js`         Initializes and exports the
                                      Razorpay SDK client from the
                                      configured key ID and secret;
                                      exports `null` if credentials are
                                      absent.

  `server/config/cloudinary.js`       Configures the Cloudinary SDK with
                                      cloud name, API key and API secret
                                      from environment variables.
  -----------------------------------------------------------------------

### 5.2 Backend --- Routes

  -----------------------------------------------------------------------
  File                                Purpose and important function
  ----------------------------------- -----------------------------------
  `server/routes/authRoutes.js`       Maps registration, email
                                      verification, login, current-user,
                                      logout and Google OAuth
                                      start/callback endpoints to
                                      authentication controllers and
                                      middleware.

  `server/routes/productRoutes.js`    Defines public product
                                      listing/detail endpoints and
                                      admin-protected product creation,
                                      editing, deletion and
                                      image-management endpoints.

  `server/routes/cartRoutes.js`       Applies authentication to the
                                      entire cart router and maps cart
                                      retrieval, item addition, quantity
                                      update, item removal and cart
                                      clearing.

  `server/routes/orderRoutes.js`      Maps authenticated customer order
                                      creation, order history, order
                                      detail and cancellation endpoints.

  `server/routes/paymentRoutes.js`    Protects Razorpay order creation
                                      and payment verification endpoints
                                      with authentication. Webhook
                                      registration is in `app.js`.

  `server/routes/adminRoutes.js`      Applies authentication and
                                      ADMIN-role authorization to
                                      dashboard, customer management,
                                      order administration and manual
                                      reconciliation routes.
  -----------------------------------------------------------------------

### 5.3 Backend --- Controllers

  ------------------------------------------------------------------------------------------
  File                                                Purpose and important function
  --------------------------------------------------- --------------------------------------
  `server/controllers/authController.js`              Implements customer registration,
                                                      email verification, password login,
                                                      current-user retrieval and
                                                      logout/cookie clearing.

  `server/controllers/googleAuthController.js`        Completes Google login after Passport
                                                      validates the Google identity, then
                                                      creates the application's
                                                      authenticated session/token response.

  `server/controllers/productController.js`           Implements product listing/detail and
                                                      admin product CRUD, product content
                                                      updates, image upload, image
                                                      replacement, deletion and reordering.

  `server/controllers/cartController.js`              Implements authenticated cart
                                                      operations and uses cart helper logic
                                                      to return product details, stock
                                                      availability and calculated totals.

  `server/controllers/orderController.js`             Implements customer order
                                                      creation/history/detail/cancellation
                                                      and admin order
                                                      listing/detail/status-management
                                                      operations.

  `server/controllers/paymentController.js`           Creates Razorpay orders and verifies
                                                      payment results, connecting gateway
                                                      responses to the application's
                                                      order/payment records.

  `server/controllers/razorpayWebHookController.js`   Handles incoming Razorpay webhook
                                                      requests, including gateway event
                                                      verification/processing and
                                                      persistence of webhook-related payment
                                                      updates.

  `server/controllers/adminController.js`             Implements admin user/customer
                                                      management, activation changes,
                                                      dashboard aggregation and the manual
                                                      payment/refund reconciliation action.
  ------------------------------------------------------------------------------------------

### 5.4 Backend --- Middleware, Services, Utilities and Models

  ---------------------------------------------------------------------------------------
  File                                                Purpose and important function
  --------------------------------------------------- -----------------------------------
  `server/middleware/authMiddleware.js`               Reads the JWT from the HttpOnly
                                                      cookie, verifies its
                                                      signature/claims, checks the latest
                                                      user status in PostgreSQL and
                                                      attaches the authenticated user to
                                                      the request.

  `server/middleware/authorizeRole.js`                Checks that a request is
                                                      authenticated and that the user's
                                                      current database role is included
                                                      in the route's allowed roles.

  `server/middleware/uploadMiddleware.js`             Configures in-memory Multer
                                                      uploads, file count/size and MIME
                                                      restrictions, then validates actual
                                                      image signatures for product
                                                      uploads.

  `server/services/emailService.js`                   Creates a Nodemailer SMTP
                                                      transporter and sends
                                                      account-verification emails
                                                      containing the time-limited
                                                      verification link.

  `server/services/paymentReconciliationService.js`   Compares Razorpay payment/refund
                                                      records with PostgreSQL orders,
                                                      validates amounts/currency, applies
                                                      guarded updates and returns
                                                      reconciliation summaries.

  `server/jobs/paymentReconciliationJob.js`           Registers the `0 */3 * * *` cron
                                                      schedule and invokes payment/refund
                                                      reconciliation every three hours
                                                      with updates enabled.

  `server/utils/verificationToken.js`                 Generates a cryptographically
                                                      random email token, hashes it with
                                                      SHA-256 for storage and sets a
                                                      15-minute expiry.

  `server/utils/cartHelpers.js`                       Creates/loads a user's cart,
                                                      enriches cart items with MongoDB
                                                      products, calculates totals and
                                                      stock states, and validates MongoDB
                                                      product IDs.

  `server/utils/cloudinaryUpload.js`                  Uploads image buffers to the
                                                      Cloudinary product folder and
                                                      deletes stored images by Cloudinary
                                                      public ID.

  `server/models/Product.js`                          Defines the Mongoose Product
                                                      schema, including price, category,
                                                      quantity, descriptions, brand,
                                                      highlights, specifications and
                                                      image metadata.

  `server/validators/authValidator.js`                Contains authentication-related
                                                      request validation definitions used
                                                      to validate incoming auth data.

  `server/validators/loginValidator.js`               Contains login request validation
                                                      rules for the authentication flow.
  ---------------------------------------------------------------------------------------

### 5.5 Backend --- Database Schema and Migrations

  -------------------------------------------------------------------------------------------------------------------
  File                                                                            Purpose and important function
  ------------------------------------------------------------------------------- -----------------------------------
  `server/prisma/schema.prisma`                                                   Declares the Prisma Client
                                                                                  generator output and PostgreSQL
                                                                                  datasource provider for the
                                                                                  relational data model.

  `server/prisma/migrations/migration_lock.toml`                                  Records the database provider
                                                                                  associated with the Prisma
                                                                                  migration history.

  `server/prisma/migrations/20261022122800_init/migration.sql`                    Initial relational schema
                                                                                  migration. Establishes the starting
                                                                                  database structures for the
                                                                                  application.

  `server/prisma/migrations/20261023152136_add_auth_fields/migration.sql`         Adds authentication-related fields
                                                                                  to the relational user model.

  `server/prisma/migrations/20261030013054_add_user_role/migration.sql`           Adds user-role support required for
                                                                                  customer/admin authorization.

  `server/prisma/migrations/20261111211343_add_cart/migration.sql`                Adds relational cart and cart-item
                                                                                  structures.

  `server/prisma/migrations/20261111235318_add_orders/migration.sql`              Adds order-related relational
                                                                                  structures and fields.

  `server/prisma/migrations/20261113043050_add_razorpay_fields/migration.sql`     Adds Razorpay-related fields to
                                                                                  support gateway order/payment
                                                                                  tracking.

  `server/prisma/migrations/20261113053933_add_webhook_event/migration.sql`       Adds persistent webhook event
                                                                                  tracking for gateway notifications.

  `server/prisma/migrations/20261119073337_add_user_is_active/migration.sql`      Adds the user activation flag used
                                                                                  by admin account controls and
                                                                                  authentication checks.

  `server/prisma/migrations/20261128031337_add_refund_management/migration.sql`   Adds refund-management database
                                                                                  structures and fields used for
                                                                                  refund reconciliation and tracking.
  -------------------------------------------------------------------------------------------------------------------

### 5.6 Frontend --- Application Setup and Shared State

  -----------------------------------------------------------------------------
  File                                      Purpose and important function
  ----------------------------------------- -----------------------------------
  `client/package.json`                     Defines frontend dependencies and
                                            scripts for running, building,
                                            linting and previewing the Vite
                                            application.

  `client/package-lock.json`                Locks frontend dependency versions
                                            for reproducible package
                                            installation.

  `client/index.html`                       HTML document template into which
                                            Vite mounts the React application.

  `client/vite.config.js`                   Configures Vite for the frontend
                                            development and production build
                                            process.

  `client/eslint.config.js`                 Defines linting rules and
                                            configuration for frontend source
                                            files.

  `client/vercel.json`                      Provides Vercel deployment/routing
                                            configuration for the single-page
                                            frontend application.

  `client/src/main.jsx`                     React entry point. Mounts the root
                                            application and applies global
                                            styling/providers required at
                                            startup.

  `client/src/App.jsx`                      Root application component that
                                            composes the main application
                                            structure and route setup.

  `client/src/index.css`                    Global stylesheet containing base
                                            styles and shared visual rules for
                                            the frontend.

  `client/src/services/api.js`              Centralized API client
                                            configuration used by frontend
                                            components and contexts to
                                            communicate with the backend.

  `client/src/context/AuthContext.jsx`      Owns shared authentication state
                                            and auth-related actions for login,
                                            registration, logout and
                                            current-user handling.

  `client/src/context/ProductContext.jsx`   Provides shared product data and
                                            product-fetching state/actions to
                                            storefront and product components.

  `client/src/context/CartContext.jsx`      Provides shared cart state and
                                            actions for fetching, adding,
                                            updating and removing cart items.

  `client/src/context/OrderContext.jsx`     Provides shared order data and
                                            actions used by customer order
                                            pages and order workflows.

  `client/src/context/PaymentContext.jsx`   Provides shared payment/checkout
                                            state and payment-related frontend
                                            actions.
  -----------------------------------------------------------------------------

### 5.7 Frontend --- Routing

  -----------------------------------------------------------------------------
  File                                      Purpose and important function
  ----------------------------------------- -----------------------------------
  `client/src/routes/AppRoutes.jsx`         Defines the frontend route table
                                            and connects URLs to storefront,
                                            customer and admin pages.

  `client/src/routes/ProtectedRoutes.jsx`   Restricts protected frontend routes
                                            to authenticated users and handles
                                            unauthenticated navigation.

  `client/src/routes/PublicOnlyRoute.jsx`   Restricts public-only pages, such
                                            as login/register, from being shown
                                            to users who already have an active
                                            session.
  -----------------------------------------------------------------------------

### 5.8 Frontend --- Shared Components

  --------------------------------------------------------------------------------------
  File                                               Purpose and important function
  -------------------------------------------------- -----------------------------------
  `client/src/components/common/Navbar.jsx`          Renders the shared navigation
                                                     interface and links users to the
                                                     main storefront/account areas.

  `client/src/components/layout/HeroCarousel.jsx`    Displays the home-page hero/banner
                                                     carousel using the frontend's
                                                     promotional visual content.

  `client/src/components/products/ProductCard.jsx`   Renders an individual product
                                                     summary/card for product listing
                                                     and browsing interfaces.
  --------------------------------------------------------------------------------------

### 5.9 Frontend --- Customer Pages

  ------------------------------------------------------------------------------
  File                                       Purpose and important function
  ------------------------------------------ -----------------------------------
  `client/src/pages/Home.jsx`                Renders the storefront landing page
                                             and its primary promotional/product
                                             sections.

  `client/src/pages/Products.jsx`            Displays the product catalogue and
                                             its browsing/listing interface.

  `client/src/pages/ProductDetails.jsx`      Displays detailed information for a
                                             selected product and exposes
                                             product-specific shopping actions.

  `client/src/pages/Register.jsx`            Presents the customer registration
                                             form and submits registration
                                             information to the backend.

  `client/src/pages/Login.jsx`               Presents the login form and Google
                                             sign-in entry point for existing
                                             users.

  `client/src/pages/CheckEmail.jsx`          Informs a newly registered user to
                                             check their email for the
                                             verification message.

  `client/src/pages/EmailVerification.jsx`   Handles the email-verification
                                             link/token flow and presents the
                                             verification result.

  `client/src/pages/Profile.jsx`             Displays the signed-in user's
                                             profile information.

  `client/src/pages/Cart.jsx`                Displays cart items, quantities,
                                             stock/availability information and
                                             cart totals.

  `client/src/pages/Checkout.jsx`            Presents checkout and payment
                                             initiation flow for the current
                                             cart/order.

  `client/src/pages/MyOrders.jsx`            Displays the signed-in customer's
                                             order history.

  `client/src/pages/OrderDetails.jsx`        Displays details and status
                                             information for an individual
                                             customer order.

  `client/src/pages/NotFound.jsx`            Displays the fallback page when a
                                             frontend URL does not match a
                                             configured route.
  ------------------------------------------------------------------------------

### 5.10 Frontend --- Admin Pages

  ----------------------------------------------------------------------------------------
  File                                                 Purpose and important function
  ---------------------------------------------------- -----------------------------------
  `client/src/pages/admin/AdminDashboard.jsx`          Displays administrative overview
                                                       metrics and dashboard summaries.

  `client/src/pages/admin/AdminProducts.jsx`           Lists and manages products in the
                                                       admin product catalogue interface.

  `client/src/pages/admin/AdminCreateProduct.jsx`      Provides the admin form for
                                                       creating a new product.

  `client/src/pages/admin/AdminEditProduct.jsx`        Provides the admin interface for
                                                       editing product content and product
                                                       information.

  `client/src/pages/admin/AdminStockManagement.jsx`    Provides the administrative
                                                       inventory/stock management
                                                       interface.

  `client/src/pages/admin/AdminCustomers.jsx`          Lists customer accounts for
                                                       administrative review and
                                                       management.

  `client/src/pages/admin/AdminCustomersDetails.jsx`   Displays details and management
                                                       information for an individual
                                                       customer.

  `client/src/pages/admin/AdminOrders.jsx`             Lists orders for administrative
                                                       monitoring and processing.

  `client/src/pages/admin/AdminOrderDetails.jsx`       Displays an individual order's
                                                       administrative details and
                                                       available management actions.
  ----------------------------------------------------------------------------------------

### 5.11 Project Documentation and Test/Utility Files

  -------------------------------------------------------------------------------------
  File                                              Purpose and important function
  ------------------------------------------------- -----------------------------------
  `server/test.js`                                  Standalone backend test/diagnostic
                                                    script; inspect its contents before
                                                    treating it as an automated test
                                                    suite.

  `server/test-db.js`                               Database connectivity/diagnostic
                                                    script used to test database access
                                                    independently of the main server.

  `server/test-reconciliation.js`                   Standalone script for exercising or
                                                    inspecting payment reconciliation
                                                    behavior.

  `server/test-reconciliation-refund.js`            Standalone script focused on refund
                                                    reconciliation behavior.

  `server/controllers/cart_readme.md`               Design notes/documentation for the
                                                    cart and its database relationship
                                                    approach.

  `server/routes/Order_Database_Design.md`          Documents the order database design
                                                    and its relational structure.

  `server/routes/cart.routes.readme.md`             Notes/documentation associated with
                                                    the cart API routes.

  `server/routes/adminRoutes_Testing_Readme.md`     Testing notes for admin API routes
                                                    and administrative operations.

  `server/routes/productRoutes_Testing_Readme.md`   Testing notes for product API
                                                    routes and product-management
                                                    behavior.

  `client/README.md`                                Frontend project readme, generally
                                                    containing the Vite starter/project
                                                    setup information.
  -------------------------------------------------------------------------------------

------------------------------------------------------------------------

## 6. Environment Configuration Reference

The source reads configuration from environment variables. Do not commit
actual `.env` values or publish credentials.

  -----------------------------------------------------------------------
  Variable                            Purpose
  ----------------------------------- -----------------------------------
  `PORT`                              Backend listening port; defaults to
                                      `5050` in `server.js`.

  `NODE_ENV`                          Controls production cookie security
                                      behavior.

  `CLIENT_URL`                        Allowed frontend CORS origin and
                                      destination used for email/OAuth
                                      redirects.

  `JWT_SECRET`                        Secret used to sign and verify
                                      application JWTs.

  `OAUTH_SESSION_SECRET`              Secret used by Express Session for
                                      temporary OAuth state validation.

  `DATABASE_URL`                      PostgreSQL connection string used
                                      by Prisma's PostgreSQL adapter and
                                      Prisma CLI configuration.

  `MONGODB_URI`                       MongoDB connection string used by
                                      Mongoose.

  `GOOGLE_CLIENT_ID`                  Google OAuth client identifier.

  `GOOGLE_CLIENT_SECRET`              Google OAuth client secret.

  `GOOGLE_CALLBACK_URL`               Backend Google OAuth callback URL.

  `RAZORPAY_KEY_ID`                   Razorpay API key identifier.

  `RAZORPAY_KEY_SECRET`               Razorpay API secret.

  `CLOUDINARY_CLOUD_NAME`             Cloudinary account cloud name.

  `CLOUDINARY_API_KEY`                Cloudinary API key.

  `CLOUDINARY_API_SECRET`             Cloudinary API secret.

  `EMAIL_HOST`                        SMTP server host used by
                                      Nodemailer.

  `EMAIL_PORT`                        SMTP port; port 465 enables secure
                                      SMTP mode in the transporter.

  `EMAIL_USER`                        SMTP authentication username.

  `EMAIL_PASSWORD`                    SMTP authentication password.

  `EMAIL_FROM`                        Sender address displayed on
                                      verification emails.
  -----------------------------------------------------------------------

The frontend API base URL is configured in the frontend API
layer/environment configuration. Keep its value aligned with the
deployed backend origin.

------------------------------------------------------------------------

## 7. Important Implementation Notes and Verification Boundaries

1.  **Brevo identification:** The backend uses Nodemailer with generic
    SMTP environment variables. Brevo is not explicitly imported or
    named in the inspected source. If Brevo SMTP credentials are
    configured in deployment, describe Brevo as the SMTP delivery
    provider, not as a dedicated SDK integration.
2.  **Idempotency:** The code contains webhook event persistence,
    gateway identifiers, unique refund identifiers and guarded database
    updates. The exact webhook deduplication key and behavior should be
    described from the relevant controller/schema constraints when
    presenting this feature in an interview.
3.  **Reconciliation frequency:** The cron expression is `0 */3 * * *`;
    this runs at minute zero every three hours. The scheduled job and
    manual admin endpoint invoke reconciliation with `dryRun: false`.
4.  **Manual endpoint:** The active manual reconciliation API is
    `POST /api/admin/payments/reconcile`, and it requires an
    authenticated ADMIN role.
5.  **Disabled route:** `PATCH /api/admin/orders/:id/payment` is not
    active in this archive because its route registration is commented
    out.
6.  **Webhook route:** `/api/payments/webhook` is registered directly in
    `app.js` and deliberately receives a raw request body before
    `express.json()`.
7.  **CI workflow:** No GitHub Actions workflow file
    (`.github/workflows/*.yml`) appears in the inspected archive. Docker
    configuration is present, but CI/CD automation should not be claimed
    as implemented based on this ZIP alone.
8.  **Test script:** The backend `npm test` script currently prints
    "Error: no test specified" and exits with status 1. The standalone
    test/diagnostic scripts are present, but this package script does
    not indicate a configured automated test suite.
9.  **Deployment configuration:** The archive contains a frontend Vercel
    configuration and backend Docker/Compose files. Render service
    settings and live deployment state are external platform
    configuration and cannot be verified from the ZIP.
10. **Generated files and dependencies:** `node_modules`, built frontend
    output, generated Prisma Client files and editor/AI-agent reference
    folders are not individually catalogued above because they are
    generated, third-party or tooling content rather than
    hand-maintained application logic.

------------------------------------------------------------------------

## 8. Suggested Interview Summary

MPERN Store is a full-stack e-commerce application built with React,
Node.js and Express. It uses PostgreSQL with Prisma for transactional
entities and MongoDB with Mongoose for product catalogue and inventory
data. It implements JWT cookie authentication, Google OAuth, role-based
admin access, product and cart management, order workflows, Razorpay
payment verification and webhooks, plus scheduled and manual
payment/refund reconciliation every three hours. Product images are
stored in Cloudinary, verification emails are sent through
Nodemailer/SMTP, and the backend is containerized with Docker.
