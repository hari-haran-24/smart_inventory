# 📦 InvenTrack: Serverless Inventory Management System

A high-performance, modern inventory dashboard built with **React (Vite)**, **Node.js (Express)**, **AWS Lambda**, and **Amazon RDS (MySQL)**.

---

## 🚀 Deployment & Management

I have provided automation scripts to make managing your AWS environment easy. Run these from the root `inven_mange/` directory.

### 1. Full Redeployment
Use this if you have updated your backend code or frontend UI.
```bash
chmod +x redeploy.sh
./redeploy.sh
```

### 2. Quick Frontend Update
Use this if you only changed the React frontend and want to sync to S3.
```bash
chmod +x redeploy_frontend.sh
./redeploy_frontend.sh
```

### 3. Reset & Seed Database
Resets the RDS database to the standard **15 products (5 categories × 3 each)** with Alert (≤15) and Stop (≤5) limits.
```bash
node reset_db.js
```

---

## 🛑 How to Stop / Delete

### 💥 Permanent Delete (Cleanup)
To completely remove all resources (Lambda, S3, API Gateway) from your AWS account to stop any future costs:
```bash
chmod +x destroy.sh
./destroy.sh
```

### ⏸️ Temporary Pause (Without Deleting)
If you just want to stop access temporarily:
*   **Stop Backend**: Go to Lambda Console → Configuration → Concurrency → Set **Reserved Concurrency to 0**.
*   **Stop Frontend**: Go to S3 Console → Permissions → Delete **Bucket Policy**.

---

## 📊 Project Architecture
*   **Frontend**: React (Vite) hosted on **Amazon S3** as a static website.
*   **Backend**: Node.js Express API running on **AWS Lambda** via Serverless Framework.
*   **Database**: **Amazon RDS (MySQL)** for persistent storage.
*   **Monitoring**: **Amazon CloudWatch** with automated alarms for errors and performance.

---

## ⚡ Live URLs
*   **Frontend**: [http://inventrack-app-275023965454.s3-website-us-east-1.amazonaws.com](http://inventrack-app-275023965454.s3-website-us-east-1.amazonaws.com)
*   **Backend Health**: `https://d8d9nth51i.execute-api.us-east-1.amazonaws.com/prod/api/health`

---

## 🧪 Simulation Mode
The app includes an **Auto-Simulation** widget in the bottom-right corner. When enabled:
*   It records random sales every 5 seconds.
*   The Dashboard and Product lists **automatically update** in real-time.
*   It will trigger Low Stock (Warning) and Critical (Stop) alerts as inventory drops.

