# 🚛 TransitOps — Enterprise Fleet Intelligence & Logistics SaaS

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.2-black?style=for-the-badge&logo=next.js" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Prisma-7.8-2D3748?style=for-the-badge&logo=prisma" alt="Prisma ORM" />
  <img src="https://img.shields.io/badge/PostgreSQL-Neon_Serverless-4169E1?style=for-the-badge&logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/TailwindCSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss" alt="TailwindCSS" />
  <img src="https://img.shields.io/badge/Vercel-Deployment_Ready-000000?style=for-the-badge&logo=vercel" alt="Vercel Ready" />
</p>

> **TransitOps** is a production-grade, fullstack Fleet & Transport Operations Management platform engineered for logistics companies to replace manual logbooks with real-time payload validation, automated state transitions, driver compliance auditing, fuel efficiency tracking, and real-time vehicle ROI calculation.

---

## 🎯 Technical Architecture & Key Highlights

TransitOps is built with a modern fullstack architecture, strict state machines, complex data relationship modeling, and serverless database integration:

- **Strict State Machine Operations:** Orchestrates vehicle and driver states (`Available` $\rightarrow$ `On Trip` $\rightarrow$ `In Shop` $\rightarrow$ `Retired`) with automatic payload verification and service restoration.
- **Payload Capacity Guard:** Enforces validation rules blocking dispatch if cargo weight exceeds maximum vehicle capacity or if assigned drivers are suspended or hold expired heavy-vehicle licenses.
- **Serverless PostgreSQL Connection Pooling:** Integrated Prisma ORM with Neon Serverless `@neondatabase/serverless` WebSocket adapters to eliminate connection exhaustion in cloud edge lambdas.
- **Role-Based Access Control (RBAC):** Built Next.js Middleware security protecting routes based on 4 corporate personas (Fleet Manager, Dispatcher, Safety Officer, Financial Analyst) with brute-force lockout protection.
- **Real-Time Financial ROI Calculation:** Computes net profit per asset by dynamically evaluating trip revenue against maintenance logs and refueling expenses:
  $$\text{ROI (\%)} = \left( \frac{\text{Revenue Generated} - (\text{Maintenance Costs} + \text{Fuel Costs})}{\text{Acquisition Cost}} \right) \times 100$$
- **Responsive Modern UI/UX:** Styled with clean dark obsidian aesthetics, glassmorphism, slide-over detail inspectors, custom-themed select controls, and interactive SVG financial charts.

---

## 🌟 Key Functional Features

### 1. 📊 Operations Command Center (`/dashboard`)
- **Live Fleet KPIs:** Real-time counters for Active Vehicles, Available Vehicles, Workshop Maintenance, Active/Pending Trips, Drivers On Duty, and Fleet Utilization %.
- **Fleet Distribution Progress Bars:** Live visualization of status distribution across Available, On Trip, In Shop, and Retired assets.
- **Operational Live Board:** Rich keyword searching across Trip IDs, source/destination routes, vehicle models, registration numbers, driver names, and license IDs.

### 2. 🚛 Fleet Registry & ROI Engine (`/fleet`)
- **Complete Asset CRUD:** Add, update, inspect, and retire vehicles with registration uniqueness enforcement.
- **Slide-Over Detail Inspector:** Displays full financial breakdown (Acquisition Cost, Revenue Generated, Service Costs, Refueling Costs, Net Profit, Avg Fuel Efficiency).
- **Pagination & Filters:** Filter by vehicle type (Van, Truck, Mini Truck) and operational status.

### 3. 👥 Compliance-First Driver Registry (`/drivers`)
- **Safety Status Tracking:** Monitor driver compliance statuses (`Available` vs `Suspended`).
- **Automated Expiring License Warning Alerts:** Highlights drivers with upcoming or expired license dates and blocks dispatching to non-compliant operators.
- **Driver Performance:** Tracks trip completion rates, contact information, and license categories (LMV vs HMV).

### 4. 🔀 Trip Dispatch Board (`/trips`)
- **Dispatch Validation Engine:**
  - Blocks dispatch if cargo weight exceeds vehicle max capacity.
  - Blocks dispatch if driver is suspended or has an expired heavy-vehicle license.
  - Blocks dispatch if vehicle or driver is already assigned to an active trip.
- **Auto-Status Handler:** Automatically sets vehicle and driver to `On Trip` on dispatch, and restores both to `Available` upon trip completion (capturing final odometer and fuel burn).

### 5. 🛠️ Fuel & Maintenance Workshop Logs (`/maintenance` & `/expenses`)
- **Automated Workshop Status Flipping:** Creating an active maintenance service log automatically marks the vehicle as `In Shop` (hiding it from dispatch selectors). Completing the log restores the vehicle to `Available`.
- **Fuel Receipts Auditor:** Records liters filled, costs, and dates to compute exact km/L efficiency curves.
- **Operational Expenses:** Logs tolls and misc expenses linked directly to Trip IDs.

### 6. 📈 Analytics & CSV Reporting Suite (`/analytics`)
- **Visual Analytics:** Interactive monthly cost vs revenue charts, top costly vehicles ranking, and fuel consumption trends.
- **Export to CSV:** Filterable tabular reports with one-click **"Export to CSV"** button for business auditing.

### 7. 🔐 Role-Based Access Control & Settings (`/login` & `/settings`)
- **Multi-Persona Security:** 4 role profiles with RBAC Middleware route guarding.
- **Brute-Force Lockout:** Account lockout after 5 consecutive failed login attempts.
- **Depot Configuration:** Customize Depot Name, Currency, and Distance Unit.

---

## 🔑 Demo Access Credentials

Test the application live with any of the following pre-seeded role accounts:

| Email | Password | Role Persona | Access Rights |
| :--- | :--- | :--- | :--- |
| **`manager@transitops.in`** | `mahavir123` | **Fleet Manager** | **Full Access** to all modules, ROI tables, analytics, and settings. |
| **`raven.k@transitops.in`** | `raven123` | **Dispatcher** | Access to Dashboard, Fleet, Drivers, Trips Dispatch Board, and Maintenance. |
| **`safety@transitops.in`** | `safety123` | **Safety Officer** | Access to Dashboard, Fleet, Driver Compliance, and Workshop Logs. |
| **`analyst@transitops.in`** | `finance123` | **Financial Analyst** | Access to Dashboard, Fleet, Expenses, and Analytics suite. |

---

## 🛠️ Tech Stack & System Architecture

```
                       Browser Client (React 19)
                                  │
                       Next.js 16 (App Router)
                                  │
         ┌────────────────────────┼────────────────────────┐
         │                        │                        │
  Dashboard Views            CRUD Pages             Analytics & CSV
         │                        │                        │
         └─────────────────► Next Server Actions ◄─────────┘
                                  │
                         Business Logic Engine
                   (Validation, State Machine, RBAC)
                                  │
                           Prisma ORM 7.8
                                  │
                    Neon Serverless PostgreSQL (Cloud)
```

| Component | Technology |
| :--- | :--- |
| **Frontend Framework** | Next.js 16 (App Router, Turbopack) |
| **UI Library** | React 19, Tailwind CSS v4, Lucide React Icons |
| **Language** | TypeScript 5 |
| **Database** | Serverless PostgreSQL on Neon Database |
| **ORM** | Prisma ORM 7.8 (`@prisma/adapter-neon`) |
| **Security** | Next.js Middleware (RBAC Cookie Session) |
| **Deployment** | Vercel / Render |

---

## 🗄️ Database Entity-Relationship Model

```mermaid
erDiagram
    ROLE ||--o{ USER : "assigns"
    USER ||--o{ TRIP : "creates"
    VEHICLE ||--o{ TRIP : "allocated"
    DRIVER ||--o{ TRIP : "assigned"
    VEHICLE ||--o{ FUEL_LOG : "receives"
    VEHICLE ||--o{ MAINTENANCE_LOG : "undergoes"
    TRIP ||--o{ EXPENSE : "incurs"

    ROLE {
        int id PK
        string name UK
    }

    USER {
        int id PK
        string email UK
        string password_hash
        string name
        int role_id FK
    }

    VEHICLE {
        int id PK
        string registration_number UK
        string model
        string type
        float max_capacity
        float odometer
        float acquisition_cost
        string status
        string region
    }

    DRIVER {
        int id PK
        string name
        string license_number UK
        string license_category
        datetime license_expiry
        string contact_number
        float trip_completion_rate
        string safety_compliance_status
        string active_status
    }

    TRIP {
        int id PK
        string source
        string destination
        int vehicle_id FK
        int driver_id FK
        float cargo_weight
        float planned_distance
        float final_odometer
        float fuel_consumed
        string status
        string eta
        int created_by_id FK
    }

    FUEL_LOG {
        int id PK
        int vehicle_id FK
        float liters
        float cost
        datetime date
    }

    MAINTENANCE_LOG {
        int id PK
        int vehicle_id FK
        string description
        float cost
        datetime start_date
        datetime end_date
        string status
    }

    EXPENSE {
        int id PK
        int trip_id FK
        float toll
        float other
        float maintenance_linked
        float total
        datetime date
    }

    SETTINGS {
        int id PK
        string depot_name
        string currency
        string distance_unit
    }
```

---

## ⚡ Quick Start & Local Development Setup

### 1. Prerequisites
Ensure you have **Node.js (v18.0+)** and **npm** installed.

### 2. Clone Repository
```bash
git clone https://github.com/CodesByY22/TransitOps.git
cd TransitOps
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Create a `.env` file in the project root:
```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
SESSION_SECRET="replace-with-random-64-char-hex-string"
```

### 5. Synchronize Database & Seed Mock Data
```bash
npx prisma db push
npx tsx prisma/seed.ts
```

### 6. Run Local Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🚀 One-Click Deployment Guide

TransitOps includes pre-configured deployment blueprints for **Vercel** and **Render**.

### Option A: Deploy on Vercel (Recommended)

1. **Push your repository** to GitHub:
   ```bash
   git add .
   git commit -m "Deploy TransitOps SaaS platform"
   git push origin master
   ```
2. **Import to Vercel**:
   - Go to [Vercel Dashboard](https://vercel.com/new).
   - Select `CodesByY22/TransitOps`.
3. **Set Environment Variables**:
   - `DATABASE_URL`: `postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require`
   - `SESSION_SECRET`: generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
4. Click **Deploy**. Vercel will automatically use `vercel.json` and execute `prisma generate && next build`.

---

### Option B: Deploy on Render

1. **Create Web Service** on [Render Dashboard](https://dashboard.render.com/).
2. **Connect GitHub repository**: Select `CodesByY22/TransitOps`.
3. **Configure Settings**:
   - **Environment:** `Node`
   - **Build Command:** `npm install && npx prisma generate && npm run build`
   - **Start Command:** `npm run start`
4. **Environment Variable**:
   - Add `DATABASE_URL` with your Neon PostgreSQL connection string.
5. Click **Create Web Service**.

---

## 📝 Verification & Build Quality

* **TypeScript Compilation:** 0 errors on strict TypeScript 5 checks.
* **Production Build:** Passes `npm run build` cleanly with Next.js Turbopack.
* **Linting:** Passes ESLint checks cleanly with 0 warnings.
* **Database Connection:** Validated on Neon Serverless PostgreSQL with full logistics mock dataset.

---

<p align="center">
  Built with ❤️ by <b>CodesByY22</b> • Star ⭐ this repository if you find it helpful!
</p>
