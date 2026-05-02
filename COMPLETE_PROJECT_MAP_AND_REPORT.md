# 📁 COMPLETE PROJECT MAP: InvenTrack Serverless Inventory System

This is a comprehensive, non-summarized technical document covering the entire lifecycle, architecture, and implementation of the InvenTrack project.

---

## 1. PROJECT VISION & OBJECTIVE
The goal of this project was to build a production-grade, serverless inventory management system on AWS. The system provides real-time stock tracking, analytics-driven dashboards, and automated simulation tools to test inventory flow under pressure. 

---

## 2. SYSTEM ARCHITECTURE (A-to-Z)

### A. Hosting Layer (Frontend)
*   **Service**: Amazon S3.
*   **Implementation**: Static Website Hosting enabled.
*   **Build Tool**: Vite (React 18).
*   **Security**: S3 Bucket Policy configured for `PublicReadGetObject`.

### B. Compute Layer (Backend API)
*   **Service**: AWS Lambda + Amazon API Gateway.
*   **Integration**: Node.js Express app wrapped using `serverless-http`.
*   **Framework**: Serverless Framework v3.
*   **Environment**: Deployed to `us-east-1` (North Virginia).

### C. Data Layer (Persistence)
*   **Service**: Amazon RDS (MySQL 8.0).
*   **Specs**: `db.t3.micro`, 20GB Storage, Publicly Accessible.
*   **Security**: Security Group `sg-0aaa2851fe2d1b965` opening TCP port 3306.

---

## 3. DATABASE SCHEMA & DATA MODEL

### SQL Table Structure:
1.  **`users`**: Manages auth roles (Admin/Staff). Stores Bcrypt hashed passwords.
2.  **`suppliers`**: Detailed profiles for vendors including contact info and performance ratings.
3.  **`products`**: The core inventory table.
    *   `quantity`: Current stock.
    *   `reorder_level`: Threshold for "Warning" (15).
    *   `stop_limit`: Threshold for "Critical Stop" (5).
4.  **`orders`**: Tracks purchase orders (Stock-in).
5.  **`order_items`**: Maps products to specific purchase orders.
6.  **`stock_movements`**: Audits every single change in stock quantity (Purchase, Sale, Adjustment).
7.  **`audit_logs`**: Tracks admin actions for accountability.

### The 5x3 Seeding Strategy:
The database is initialized with exactly **5 Categories** with **3 Products** each (15 total):
*   **Electronics**: Wireless Mouse, USB-C Hub, Mechanical Keyboard.
*   **Furniture**: Office Chair, Standing Desk, Filing Cabinet.
*   **Stationery**: A4 Paper Ream, Printer Ink, Marker Set.
*   **Networking**: Ethernet Cable, WiFi Router, Network Switch.
*   **Safety**: Fire Extinguisher, First Aid Kit, Safety Helmet.

---

## 4. IN-DEPTH PAGE & FEATURE BREAKDOWN

### 🏠 Dashboard Page
*   **Real-Time Stat Cards**: Interactive cards that link to filtered views.
*   **Intelligent Alerts**: A table that only shows items at or below their alert levels.
*   **Dual-Badge System**: 
    *   `stock_status = 'warning'`: Quantity ≤ 15.
    *   `stock_status = 'critical'`: Quantity ≤ 5.
*   **Quick Actions**: A "Restock" button that opens a pre-filled Modal for ordering from the primary supplier.

### 📦 Products Page
*   **Full CRUD**: Add, Edit, Delete (Admin only), and List.
*   **Inventory Logic**: Uses `badge-danger` and `badge-warning` CSS classes to highlight stock issues.
*   **Sales Simulator Row-Action**: A cart icon on every product row that triggers a `POST /api/products/:id/sell` request.
*   **Export**: Built-in CSV export functionality for inventory data.

### 📊 Reports & Analytics Page
*   **Trend Analysis**: Uses Recharts to show stock value distribution.
*   **Audit Trail**: A scrollable history of `stock_movements` showing exactly who changed what and when.
*   **Inventory Value**: Calculates `quantity * unit_price` across the entire catalog.

### 🚚 Suppliers & Orders Pages
*   **Supplier Directory**: Manage contacts and ratings for reordering.
*   **PO Workflow**: Create purchase orders that automatically update stock levels once "Completed."

---

## 5. CORE UI COMPONENTS & DYNAMIC LOGIC

### 🔄 The "Real-Time" Refresh System
We solved the problem of static pages needing refresh via a **Global Event Bus**:
1.  **Trigger**: When a sale is recorded (either by the simulation or the user), the code runs: `window.dispatchEvent(new CustomEvent('inventory-updated'))`.
2.  **Listener**: The `Dashboard` and `Products` pages use `useEffect` hooks to listen for this event.
3.  **Result**: The UI re-fetches its data immediately, making the app feel alive and "live."

### 🤖 Simulation Widget
*   **Function**: A floating control center for stress-testing.
*   **Logic**: Every 5 seconds, it polls the products list, finds an item with stock, and deducts 1-3 units.
*   **User Feedback**: Displays a "Toast" notification (e.g., "Sold 2x Wireless Mouse") every time a sale happens.

---

## 6. INFRASTRUCTURE & AUTOMATION SCRIPTS

### `redeploy.sh` (The Lifeline)
*   Builds the React production bundle using Vite.
*   Syncs files to the S3 bucket.
*   Deploys the Node.js API to Lambda.
*   Updates the API Gateway endpoints.

### `reset_db.js` (The Ground Truth)
*   Drops all existing tables in RDS.
*   Re-applies the `schema.sql`.
*   Seeds the 15-product data set to ensure a consistent environment.

### `destroy.sh` (Safety & Cleanup)
*   Safely removes the Serverless stack.
*   Empties and deletes the S3 bucket.
*   Deletes the RDS database instance (skipping final snapshot).

---

## 7. MONITORING & SECURITY
*   **CloudWatch**: Automated logs for every Lambda execution.
*   **Alarms**: Configured for Error Rates, RDS CPU usage, and Storage limits.
*   **JWT Security**: All backend routes are protected with JsonWebToken middleware.
*   **CORS**: Restricted to allow requests only from the verified S3 website origin.
