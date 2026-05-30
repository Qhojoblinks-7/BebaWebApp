# Requirements Document: BebaWebApp

## 1. Project Overview
**BebaWebApp** is a lightweight, high-performance, mobile-responsive full-stack web application designed for a single-rider bicycle courier and logistics service operating in high-density, traffic-prone zones of Accra, Ghana (Accra Central, Kaneshie, Osu, Mamprobi, and Dansoman). The application caters to two distinct audiences: local public customers (vendors, e-commerce stores, individuals) requesting on-demand deliveries, and an authenticated administrator (the rider) managing logistics on the go.

---

## 2. Target Audience & Operational Scope
* **Target Territories:** Accra Central, Kaneshie, Osu, Mamprobi, and Dansoman.
* **Core Services:** On-Demand Courier/Errand Services, Scheduled E-Commerce Deliveries, and Time-Sensitive Food Deliveries.
* **Operational Constraints:** Formulated to protect the rider's alternating university lecture/study blocks through strict evening delivery windows and manual shift toggles.

---

## 3. Tech Stack Architecture
* **Frontend Framework:** React.js initialized via Vite.
* **Styling & Component Library:** Tailwind CSS and Shadcn UI.
* **Backend-as-a-Service (BaaS):** Supabase (PostgreSQL, Storage, and Realtime).
* **Geographical Engine:** PostGIS extension enabled on PostgreSQL.
* **Serverless Layer:** Supabase Edge Functions (TypeScript/Deno) for secure backend pricing math.

---

## 4. Functional Requirements

### 4.1 Customer-Facing Features (Public)
* **Order Request Form:** * Input customer details, item description, and payment method choice (Cash vs. Mobile Money).
    * Address integration via autocomplete text search capturing exact coordinates (Latitude/Longitude).
    * Dynamic dropdown selection for regional neighborhoods/zones to handle local pricing adjustments.
* **Lightweight Proof of Payment (PoP) Uploader:**
    * Conditional image file uploader that appears only if the user selects "MoMo" as their payment method.
    * **Enforced Constraints:** Strict frontend and backend validation rejecting uploads larger than **2MB** or file formats outside of standard compressed web images (`.jpg`, `.jpeg`, `.png`, `.webp`).
* **Real-Time Order Tracking Portal:**
    * A clean tracking dashboard accessible via a unique order ID string.
    * Displays direct text status updates (e.g., "Pending", "Picked Up", "Delivered").
    * Calculates real-time straight-line proximity readouts (e.g., *"Rider is 3.4 km away from your pickup"*).
    * Supports batch-aware ETAs, informing the user if preceding stops exist along the active route.

### 4.2 Administrator Features (Authenticated Rider View)
* **Secure Authentication Panel:** Protected login space for the sole-proprietor rider powered by Supabase Auth.
* **Mapless Delivery Fleet Hub:**
    * Eliminates embedded client-side map rendering engines to conserve processing cycles and smartphone battery.
    * Converts captured customer coordinates into actionable, one-tap outgoing links that open directly inside native phone navigation apps (`https://www.google.com/maps/dir/?api=1&destination=lat,lng`).
* **Order Workflow State Manager:** Interface options to toggle individual order states from `Pending` ➔ `Picked Up` ➔ `Delivered`, alongside instant `Verified` switches for MoMo screenshots.
* **Shift & Schedule Protection Layer:**
    * A manual dashboard switch that activates **"Food Delivery Mode"** exclusively during dedicated shift days and specific peak windows (11:00 AM – 2:00 PM), leaving standard scheduled package options restricted to set evening slots.
    * A **"Start Delivery Shift"** toggle tracking switch utilizing the browser's Web Geolocation API (`navigator.geolocation.watchPosition`) to sync active rider positioning coordinates back to Supabase at regular intervals (1–2 minutes) to limit battery consumption.
* **Batching & Route Order Optimizer:**
    * Capabilities to bind multiple independent regional requests under a single `batch_id`.
    * Sequential index assignment input (`delivery_sequence`) to explicitly organize the prioritized chain of pickups and drop-offs.

---

## 5. Non-Functional Requirements & Database Rules

### 5.1 Pricing Calculations (Hybrid Engine Logic)
Pricing must be calculated securely via database function parameters to prevent frontend JavaScript manipulation:
* **Intra-Zone Internal Trip:** If `pickup_zone == delivery_zone`, the billing defaults to a static local flat rate (e.g., GH₵ 15).
* **Cross-Zone Trip:** If zones do not match, the system triggers a PostGIS geographical distance query (`st_distance`).
    * *Base Distance:* Up to a 5km ceiling, a standard flat fee applies (e.g., GH₵ 25).
    * *Dynamic Accumulator:* Every additional kilometer calculated outside the base limit adds an incremental variable charge (e.g., GH₵ 4/km).

### 5.2 Security Policies (Row Level Security)
* `public.orders`: Public access is restricted strictly to an `INSERT` policy (submitting an order) and selective `SELECT` tracking calls via specified RPC filters. Full read/write management actions require an authenticated session role.
* `public.rider_status`: Public visibility allows active position reading via `SELECT`, while mutating coordinates via `UPDATE`/`UPSERT` is guarded strictly behind authentication.
* `storage.objects`: The `momo-receipts` bucket is hardened through storage metadata evaluation policies to reject objects over 2MB or invalid MIME types.

---

## 6. Automation & Integration Goals
* **WhatsApp Notification Gateway:** Deep hooks to bind status mutations (e.g., moving an item to `picked_up` or updating active sequence intervals) with automated message dispatches sent straight to customer and vendor phones via lightweight gateway services (such as Twilio, Baileys, or Evolution API).



BebaWebApp/
├── .env.local                  # Secure API credentials (keep out of Git)
├── index.html                  # Main entry page HTML shell
├── package.json                # Project dependencies and deployment scripts
├── tailwind.config.js          # Tailwind CSS style overrides
├── vite.config.js              # Vite bundler configuration (includes @ alias)
src/
│
├── main.jsx                    # Mounts React to the DOM root index
├── App.jsx                     # Global routing hub (React Router DOM)
├── index.css                   # Global styles + Tailwind directives + Shadcn variables
│
├── assets/                     # Graphic design assets
│   └── logo.png                # Beba branding logo
│
├── services/                   # External API clients
│   └── supabaseClient.js       # Initialized Supabase BaaS connection instance
│
├── context/                    # Global state engines
│   └── AuthContext.jsx         # Tracks your admin session state and login credentials
│
├── utils/                      # Pure JavaScript business logic
│   ├── pricingMath.js          # Core engine calculating zone matching vs. PostGIS per-km fees
│   └── formatters.js           # Formats numbers to clean Ghanaian Cedis (e.g., GH₵ 15.00)
│
├── hooks/                      # Custom reactive wrappers
│   └── useRiderLocation.js     # Manages navigator.geolocation loops to fire updates to Supabase
│
├── components/                 # Reusable layout building blocks
│   ├── ui/                     # SHADCN UI RAW CODE DIR (Generated by CLI)
│   │   ├── button.jsx
│   │   ├── input.jsx
│   │   ├── select.jsx
│   │   ├── dialog.jsx
│   │   ├── card.jsx
│   │   └── toast.jsx
│   │
│   ├── Navbar.jsx              # Universal top navigation layout
│   ├── OrderCard.jsx           # Individual modular display element for incoming requests
│   └── ScreenshotUpload.jsx    # Secure file uploader handling the 2MB size limit constraint
│
└── pages/                      # Unique application routes
    ├── Home.jsx                # Splash page routing customers to order entry or tracking portals
    ├── CreateOrder.jsx         # Public intake form capturing addresses, zones, and MoMo assets
    ├── TrackOrder.jsx          # Public tracking view rendering real-time distance proximity readouts
    ├── Login.jsx               # Protected authentication entrance for the rider
    ├── Dashboard.jsx           # The primary command console for viewing and updating order workflows
    ├── Batches.jsx             # Logistics hub to combine requests under unified sequence arrays
    └── ShiftPanel.jsx          # Operational switchboards managing live status metrics and "Food Modes"
    