# 🛡️ ChurnShield AI

### AI-Powered Customer Retention Intelligence Platform

ChurnShield AI is an intelligent customer retention platform designed to help Customer Success teams detect churn risk early, understand why customers are at risk, prioritize high-impact accounts, and take action before revenue is lost.

It combines customer health analytics, AI-powered risk intelligence, revenue exposure analysis, intervention workflows, and an interactive 3D dashboard into one command center.

---

## 🚀 Key Features

### 🤖 AI Signal Center
Automatically identifies high-risk customers and surfaces actionable churn signals using customer health data.

### 📊 Customer Health Intelligence
Monitor:
- Customer health scores
- Churn probability
- Risk levels
- Product usage changes
- Support issues
- Sentiment
- Feature adoption
- Renewal timelines

### 💰 Revenue at Risk
Calculates probability-weighted revenue exposure so teams can prioritize customers based on business impact.

### ✦ AI Copilot
Ask natural-language questions about the customer portfolio and receive AI-powered, evidence-based answers.

Powered by **Groq** for real-time AI responses.

### ⚡ Priority Actions
Ranks customers using a combination of:
- Churn probability
- ARR exposure
- Usage decline
- Support issues
- Renewal urgency

### 🧠 AI Recommendations
Generates practical retention actions and recovery strategies for at-risk customers.

### 📩 Customer Outreach
Creates personalized customer-retention outreach based on account-specific signals.

### 🔔 Alert Center
Provides real-time visibility into important churn and recovery events with:
- Unread alerts
- Read/unread state
- Customer-linked alerts
- Recovery notifications

### 🎯 Intervention Workflows
Create and track retention interventions through statuses such as:

`Recommended → In Progress → Completed`

Completed interventions can update customer health and calculate estimated revenue protected.

### 🎮 Demo Scenarios
Built-in scenarios allow judges and testers to simulate events such as:

- Usage collapse
- Support crisis
- Renewal risk
- Healthy recovery

This makes the platform easy to demonstrate without requiring a live production dataset.

### 🔐 Authentication
Supports:

- **Google Workspace OAuth**
- **Demo Login** for judges without organization accounts

Demo Login allows the complete product experience without requiring a Google Workspace account.

### 🧊 Premium 3D UI
The interface uses a light canvas with dark navy surfaces, AI-violet accents, depth, glass effects, elevated cards, and interactive 3D elements.

---

## 🏗️ Tech Stack

### Frontend
- HTML5
- CSS3
- JavaScript
- Chart.js

### Backend
- Node.js
- Express.js
- REST APIs

### AI
- Groq API
- Deterministic fallback intelligence

### Authentication
- Google OAuth 2.0
- Google Workspace domain support
- Server-side sessions

---

## 📁 Project Structure

```text
ChurnShield-AI/
│
├── data/
│   ├── customers.js
│   └── services/
│       └── riskEngine.js
│
├── public/
│   ├── index.html
│   ├── app.js
│   └── styles.css
│
├── server.js
├── package.json
├── package-lock.json
├── .env
└── README.md
