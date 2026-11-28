# Unfazed — Practice Management & Tele-Therapy Platform

**Unfazed** is a full-stack MERN practice management and client portal platform designed for mental health practitioners in India. It streamlines session scheduling, digital client intake and informed consent, Razorpay checkout with GST invoicing, clinical note isolation, real-time messaging, and practice analytics.

## Tech Stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js, Socket.io
- **Database:** MongoDB Atlas with Mongoose ODM
- **Payments & Invoicing:** Razorpay SDK (with built-in Test Checkout fallback) & automated GST PDF invoice generation

## Core Modules (Modules 1–7)
1. **Practitioner Profile & Public Booking Page:** Branded therapist profile (`unfazed.in/dr-sharma`), session durations (`30/45/60/90 min`), automatic local timezone conversion, and real-time slot selection.
2. **Client Intake & Digital Informed Consent:** Pre-session intake questionnaire capturing presenting concerns, therapy history, sleep quality, and timestamped digital consent.
3. **Client Portal:** Dedicated portal for clients to view upcoming sessions, join video room links, download GST invoices, read shared takeaways, and message their therapist.
4. **Payments, Packages & GST Invoicing:** Razorpay integration supporting single sessions, therapy packages, webhook verification, and instant GST tax invoice generation (`CGST 9%` + `SGST 9%`).
5. **Therapist Hub & Clinical Notes:** Authenticated practitioner dashboard with client CRM, session tracking, and strict separation between **Private Clinical Notes** (therapist-only) and **Shared Takeaways** (visible in Client Portal).
6. **Real-Time Client-Therapist Chat:** Live messaging powered by Socket.io between the Therapist Hub and Client Portal.
7. **Practice Analytics & Subscription Gating:** Revenue metrics, session utilization insights, and tier-based feature gating.

## Local Setup & Installation

### 1. Clone and Install Dependencies
```bash
git clone <your-github-repo-url>
cd unfazed
npm install
