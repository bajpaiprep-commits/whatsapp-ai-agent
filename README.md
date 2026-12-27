# Chatterdesk — WhatsApp AI Revenue Agent

A calm, operational desk for B2B and SME revenue teams running an AI-powered WhatsApp sales agent. Qualify inbound leads, monitor AI confidence, take over escalated threads, manage your pipeline, simulate WhatsApp broadcast campaigns, tune playbook guardrails, and model pilot-to-expansion economics — all persisted locally in your browser via `localStorage`.

**Live Demo:** [https://whatsapp-ai-agent-five-tan.vercel.app](https://whatsapp-ai-agent-five-tan.vercel.app)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/bajpaiprep-commits/whatsapp-ai-agent)

## Demo Status

This repository is an **interactive, client-side demo** designed to showcase the product workflow and commercial model without requiring live messaging credentials:

- All conversations, leads, templates, campaign metrics, playbook rules, and pilot requests are **sample data persisted locally in your browser's `localStorage`**.
- AI responses, customer replies, broadcast delivery/read/reply metrics, and WhatsApp Business status (`Demo Mode · Simulated WABA`) are **simulated locally** using keyword-matching rules in `app.js` and seed records in `data.js`.
- **No live WhatsApp Business API / Meta webhook, LLM endpoint, CRM sync, or backend database is connected**, and no real API keys or customer data are collected or transmitted.

## Production Roadmap

Moving Chatterdesk from interactive demo to a live multi-tenant production deployment involves:

1. **Meta WhatsApp Cloud API / BSP integration** — Verified WABA onboarding, inbound/outbound webhooks, delivery/read receipts, and media support.
2. **Real calendar & CRM sync** — Two-way OAuth connectors for HubSpot, Zoho CRM, and Salesforce plus live demo scheduling (e.g., Google Calendar / Cal.com).
3. **Opt-in, template & messaging-cost controls** — Explicit WhatsApp opt-in tracking, Meta-approved template submission/status syncing, 24-hour service window enforcement, and per-tenant spend caps.
4. **Backend database, auth & tenant isolation** — Server-side persistence, user authentication/RBAC, encrypted storage, audit logs, and legal/DPDP compliance review before handling real customer data.
5. **Niche-first launch** — Validate the pilot playbook deeply in one high-volume vertical first (e.g., coaching institutes, automotive dealerships, or real estate teams) before generalizing.

## Commercial Model

Chatterdesk is designed around a three-stage land-and-expand B2B revenue motion:

1. **Paid Pilot** — `₹25,000` / 30-day pilot including 1,000 AI conversations, WhatsApp Business API onboarding, and custom playbook setup.
2. **Monthly Subscription + Usage** — `₹12,000/mo` platform fee (includes 1,000 AI conversations) + `₹0.85` per extra AI conversation.
3. **Expansion Opportunity** — Voice AI calling agent, Native CRM sync (HubSpot, Zoho, Salesforce), and Sales analytics & attribution.

All pricing across the workspace supports live switching between **INR (`₹`)** and **USD (`$`)**.

## Core Modules

- **Inbox (3-Pane Simulated WhatsApp Desk)** — Filter conversations (`All`, `AI Active`, `Needs Human`, `Qualified`), search threads, inspect simulated delivery checkmarks and AI confidence scores, toggle **AI Autopilot / Take Over**, send simulated agent replies or test customer queries inline, trigger smart keyword-aware replies via **Simulate Customer Reply**, edit lead notes/tags, and promote contacts to **Qualified**.
- **Leads Pipeline** — Drag-and-drop or button-driven Kanban board (`New Inquiry` → `Qualified` → `Demo Booked` → `Pilot Won`) with live pipeline totals, weighted forecast, Add Lead modal, and one-click CSV export.
- **Broadcasts** — Sample Meta-style WhatsApp template manager, **New Campaign** composer modal with audience segmentation, variable substitution, subtle phone preview frame, estimated cost, and simulated campaign history tracking.
- **AI Playbook** — Manage auto-reply knowledge rules (add, edit, toggle active/paused, delete), configure escalation guardrails (confidence threshold slider, IST business hours, handoff trigger keywords), and test rules interactively.
- **Pricing & Pilot** — Interactive 3-stage commercial calculator with conversation volume slider, expansion add-on toggles, live INR/USD switching, Year-1 investment summary, and **Start 30-Day Pilot** request capture stored in `localStorage`.
- **Utilities** — Leads CSV export and Reset Demo Data with confirmation modal.

## Tech Stack

- Semantic **HTML5**
- Vanilla **CSS** with custom properties, `Plus Jakarta Sans` + `DM Mono` typography, and responsive breakpoints down to `390px`
- Vanilla **ES6 JavaScript** (`data.js` seed state + `app.js` controller) with `localStorage` persistence
- Zero build step, zero runtime framework dependencies — deploys directly as a static site on Vercel

## Project Structure

```text
whatsapp-ai-agent/
├── index.html      # Semantic app shell, navigation rail, and top bar
├── styles.css      # Design tokens, calm alabaster/emerald theme, responsive layout
├── data.js         # Realistic Indian SME/B2B seed data, templates, and playbook rules
├── app.js          # State management, 5 interactive views, modals, CSV export
├── vercel.json     # Clean URLs and HTTP security headers
├── .gitignore
└── README.md
```

## Local Development

Open `index.html` directly in a browser, or serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.
