# 📗 Deep-Dive Technical Documentation: InvenTrack Serverless

This document provides an exhaustive, component-by-component breakdown of the InvenTrack system for advanced reporting and architectural review.

---

## 1. 📂 Frontend Architecture & Pages

### A. Dashboard Page (`Dashboard.jsx`)
*   **Purpose**: The central command hub for the inventory system.
*   **Visual Elements**:
    *   **Stat Cards**: Six vibrant, color-coded cards displaying: Total Products, Total Suppliers, Total Orders, Pending Orders, Low Stock (≤15), and Critical Stock (≤5).
    *   **Low Stock Alerts Table**: A real-time list of items requiring attention, featuring a "Status" column with red (Critical) and orange (Warning) badges.
    *   **Recent Orders Table**: Displays the last 5 purchase orders with their current fulfillment status.
*   **Logic**:
    *   **Event Listener**: Uses `window.addEventListener('inventory-updated')` to trigger a re-fetch of stats whenever a sale is simulated elsewhere in the app.
    *   **Quick Restock**: Integrated modal that allows admins to create a purchase order directly from a low-stock alert row.

### B. Products Management (`Products.jsx`)
*   **Purpose**: Full Lifecycle Management (CRUD) of inventory items.
*   **Features**:
    *   **Search & Filter**: Real-time search by Product Name/SKU and category-based filtering.
    *   **Advanced Table**: Shows Stock levels with dynamic icons (🚨 for Critical, ⚠️ for Warning).
    *   **Sales Simulation**: A "Cart" icon on each row allows users to manually record a sale and see the stock drop instantly.
    *   **Product Form**: Handles complex validation for SKU uniqueness and allows setting custom Alert and Stop limits for each item.
*   **State Management**: Uses local state for filters and re-fetches from `/api/products` on every change.

### C. Analytics & Reports (`Reports.jsx`)
*   **Purpose**: Data visualization and long-term trend analysis.
*   **Components**:
    *   **Inventory Value Chart**: Visualizes the total monetary value of stock across different categories.
    *   **Stock Movement Logs**: A detailed audit trail showing every single `Purchase`, `Sale`, or `Adjustment` with timestamps.
    *   **Recharts Integration**: Uses the Recharts library for smooth, interactive data visualizations.

---

## 2. 🧩 Core UI Components

### A. Simulation Widget (`SimulationWidget.jsx`)
*   **The "Heart" of the Demo**: A floating widget in the bottom-right corner.
*   **The Logic**: 
    *   Uses a `setInterval` (5 seconds) when active.
    *   Randomly selects a product with stock > 5.
    *   Calculates a random sale quantity.
    *   Calls the `/api/products/:id/sell` endpoint.
    *   **Key Innovation**: Dispatches a `CustomEvent('inventory-updated')` that "wakes up" the Dashboard and Products pages to refresh their data without a page reload.

### B. Global Sidebar (`Sidebar.jsx`)
*   **Navigation**: Uses `react-router-dom` for client-side routing.
*   **Responsive Design**: Collapses on smaller screens to maximize dashboard space.
*   **Active States**: Highlights the current page to improve user orientation.

---

## 3. ⚙️ Backend Engineering (Node.js/Express)

### A. Authentication Middleware (`auth.js`)
*   **JWT Protection**: Every API request (except login) must include a Bearer Token.
*   **Role-Based Access (RBAC)**: Custom `isAdmin` middleware ensures that only administrators can delete products or view audit logs.

### B. Database Schema & Logic (`schema.sql`)
*   **Trigger-like Logic**: While the logic is in the Node.js layer, the database is optimized with **Foreign Keys** and **Indexes** on SKUs and Product Names for fast searching.
*   **Dual-Alert Columns**: 
    *   `reorder_level`: The threshold for standard warnings (default 15).
    *   `stop_limit`: The threshold for critical "Stop" alerts (default 5).

---

## 4. ☁️ AWS Serverless Implementation

### A. AWS Lambda & API Gateway
*   **Functionality**: The entire Express app is "Serverless-ified" using `serverless-http`. 
*   **Execution**: Lambda only runs when a user interacts with the app, meaning the backend costs **$0.00** when no one is using it.

### B. Amazon S3 Hosting
*   **Static Website**: The React application is built into a set of optimized HTML/JS/CSS files and synced to S3.
*   **CORS Management**: The Backend is configured to allow requests specifically from the S3 bucket's URL for security.

### C. Amazon RDS (MySQL)
*   **Persistence**: Unlike Lambda (which is ephemeral), RDS provides a permanent, reliable home for your data.
*   **Security**: Restricted to port 3306 and protected by VPC security groups.

---

## 5. 🛠️ Automation & Maintenance Scripts

*   **`redeploy.sh`**: A master script that handles the "Build -> Sync -> Deploy" cycle in one command.
*   **`reset_db.js`**: A specialized Node script that wipes the RDS instance and seeds it with 15 balanced products to ensure the demo is always perfect.
*   **`destroy.sh`**: The ultimate cleanup tool that safely removes every AWS resource, protecting the user's budget.
