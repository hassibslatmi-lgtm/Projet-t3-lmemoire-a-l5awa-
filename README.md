# AgriGov — Smart Agricultural Marketplace, Logistics & Regulatory Oversight Platform

![Status](https://img.shields.io/badge/Project-Graduation%20Thesis%20(M%C3%A9moire)-2E7D32?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-Django%20REST%20Framework-092E20?style=flat-square&logo=django)
![Frontend](https://img.shields.io/badge/Web-React%2019%20%2B%20Vite%20%2B%20Tailwind%20CSS-61DAFB?style=flat-square&logo=react)
![Mobile](https://img.shields.io/badge/Mobile-React%20Native%20(Expo)-000020?style=flat-square&logo=expo)
![AI](https://img.shields.io/badge/AI-RAG%20%2B%20Agentic%20Ordering-8A2BE2?style=flat-square)

**AgriGov** is a full-stack web, mobile, and AI-assisted platform designed to modernize agricultural supply chains, enforce government price transparency, streamline farm-to-buyer logistics, and monitor livestock health and movement via IoT/RFID tracking.

Developed as a university graduation project (*Projet de fin d'études / Mémoire*), the platform connects **Farmers**, **Buyers**, **Freelance Transporters**, and **Ministry / Veterinary Administrators** within a single regulated ecosystem.

---

## Table of Contents

- [Key Features](#key-features)
- [AgriBot AI Architecture](#agribot-ai-architecture)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [Database & Core Domain Models](#database--core-domain-models)
- [Getting Started](#getting-started)
- [API Endpoints Overview](#api-endpoints-overview)
- [Documentation & Thesis Report](#documentation--thesis-report)

---

## Key Features

### Multi-Role Ecosystem
- **Farmer Portal**: Manage agricultural inventory, track farm expenses (`finance`), fulfill incoming orders, monitor revenue/stock/livestock analytics with interactive charts, submit support complaints, and interact with **AgriBot**.
- **Buyer Marketplace**: Browse categorized produce, view product details and buyer reviews, compare prices against official benchmarks, track personal stock (`BuyerStock`), complete e-payments via **Chargily Pay**, and order directly through **AgriBot**.
- **Transporter Logistics**: Browse available delivery requests, accept or reject transport missions, manage active deliveries with interactive map routing (**Leaflet** on web, **React Native Maps** on mobile), review order history, and file complaints.
- **Ministry & Admin Oversight**: Validate or block user accounts, manage product categories, set national **Official Price** benchmarks with automatic historical logging (`PriceHistory`), inspect market & transaction analytics with CSV export, and resolve user complaints.
- **Veterinary & IoT Livestock Monitoring**: Register RFID-tagged livestock (`Cow`, `Sheep`, `Goat`), manage health and quarantine statuses, run GPS location updates with reverse geocoding (`geopy` Nominatim) to detect Wilaya transitions, and flag suspicious rapid transport movements.

### Multilingual & Accessible Interface
- Full **English (`en`)**, **French (`fr`)**, and **Arabic (`ar`)** support powered by `i18next`, with automatic **RTL/LTR** layout switching.
- Voice-enabled AI interaction supporting `ar-DZ`, `fr-FR`, and `en-US` in the web chat widget alongside backend audio transcription.

---

## AgriBot AI Architecture

AgriBot (`Backend/chat_assistant/`) goes beyond static Q&A by combining **Retrieval-Augmented Generation (RAG)** with **action execution**:

1. **Dynamic Context Assembly (`views.py`)**: On every request, the Django backend retrieves the user's profile, matching in-stock products, average product ratings, official market prices, and localized weather data (`wttr.in`), combining them with the platform knowledge base (`AGRIGOV_GUIDE.md`).
2. **LLM Inference (`ai_service.py`)**: Sends the system rules, live database context, conversation history, and user query to **`openai/gpt-oss-120b:free`** via the **OpenRouter** OpenAI-compatible API.
3. **Autonomous Ordering**: When a buyer confirms a purchase, the model emits a structured JSON action (`{"action": "place_order", "product_id": <ID>, "quantity": <QTY>}`). The backend intercepts this tag via regex, strips it from the displayed reply, creates the order atomically via `create_order_and_checkout()`, and returns a **Chargily** payment checkout URL directly in the chat UI.
4. **Speech-to-Text (`stt_service.py`)**: Supports audio upload transcription via OpenAI **Whisper** (`whisper-1`) on `/api/chat/transcribe/`, complementing browser-side Web Speech Recognition in `ChatWidget.jsx`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python, Django, Django REST Framework, Token Authentication, `django-cors-headers`, `geopy`, `requests` |
| **Web Frontend** | React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios, Recharts, Leaflet & Leaflet Routing Machine, `i18next`, Lucide React |
| **Mobile App** | React Native 0.81, Expo (~54), React Navigation (Stack & Bottom Tabs), `react-native-maps`, `expo-location`, `expo-camera`, `expo-av`, `expo-notifications`, `react-native-chart-kit` |
| **AI & External APIs** | OpenRouter API (`openai/gpt-oss-120b:free`), OpenAI Whisper (`whisper-1`), Chargily Pay API v2, `wttr.in` Weather API, Nominatim Geocoding |
| **Database** | MySQL (`agrigov_db`, configured in `Backend/core/settings.py`) / SQLite (`db.sqlite3` included for local testing) |

---

## Repository Structure

```text
.
├── Backend/                        # Django REST Framework backend
│   ├── core/                       # Project settings, root URL routing, WSGI/ASGI
│   ├── users/                      # Custom User, Farmer, Buyer, Transporter models & Admin analytics
│   ├── products/                   # Categories, Products, OfficialPrice, PriceHistory, ProductReview
│   ├── orders/                     # Orders, OrderItems, Chargily checkout, Transporter missions
│   ├── chat_assistant/             # AgriBot RAG view, OpenRouter AI service, Whisper STT service
│   ├── iot/                        # RFID livestock tracking, GPS Wilaya geocoding & movement alerts
│   ├── finance/                    # Farmer expenses & Buyer stock management
│   ├── complaints/                 # Cross-role support ticket & admin resolution system
│   ├── notifications/              # User notification endpoints
│   ├── AGRIGOV_GUIDE.md            # System prompt & policy knowledge base for AgriBot
│   └── simulator.py                # Python IoT GPS movement simulator for testing livestock alerts
│
├── projet memoire test/            # React + Vite web application
│   ├── src/
│   │   ├── components/             # Role dashboards (Admin, Farmer, Buyer, Transporter, Veterinary), ChatWidget, Shop
│   │   ├── i18n/                   # Localization files (en.json, fr.json, ar.json)
│   │   ├── services/api.js         # Centralized Axios API client
│   │   └── App.jsx                 # Client-side routes & RTL/LTR direction handler
│   └── package.json
│
├── mobile/                         # React Native (Expo) mobile application
│   ├── src/
│   │   ├── screens/                # Transporter, Farmer, Buyer, IoT Scanner & Live Tracking screens
│   │   ├── components/             # Shared mobile UI components & ChatWidget
│   │   ├── navigation/             # Role-based tab & stack navigators
│   │   ├── context/                # Auth & Notification contexts
│   │   └── services/               # Location tracking service
│   └── package.json
│
├── AGRIBOT_SYSTEM_DOCUMENTATION.md # Detailed technical & database notes for AgriBot
└── Memoire Report latest verion.pdf# Full graduation thesis report
```

---

## Database & Core Domain Models

- **`users.User` & Role Profiles (`Farmer`, `Buyer`, `Transporter`)**: Custom `AbstractUser` with role-based permissions, approval statuses, profile photos, and Expo push tokens.
- **`products.Category`, `Product`, `OfficialPrice`, `PriceHistory`, `ProductReview`**: Enforces category protection (`on_delete=PROTECT`), automated price-change auditing via an overridden `OfficialPrice.save()` hook, and 1–5 star product ratings.
- **`orders.Order` & `OrderItem`**: Stores pickup/shipping addresses, Chargily invoice IDs, transport authorization metadata, and `price_at_purchase` snapshots to preserve historical financial accuracy.
- **`iot.Animal`**: Tracks RFID tags, internal IDs, species, breed, GPS coordinates, reverse-geocoded Wilaya/location names, health/quarantine states, and `suspicious_movement` flags.
- **`finance.Expense` & `BuyerStock`**: Tracks farmer operational expenses and buyer inventory resale margins.
- **`complaints.Complaint`**: Unified ticketing workflow (`Pending`, `In Progress`, `Resolved`) accessible to Farmers, Buyers, Transporters, and Administrators.

---

## Getting Started

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** and **npm**
- **MySQL** (or switch `DATABASES` in `Backend/core/settings.py` to SQLite for quick local development)
- **Expo Go** app or Android/iOS emulator (for the mobile app)

### 1. Backend Setup (Django)

```bash
cd Backend
```

Install the required Python packages (create a virtual environment first if desired):

```bash
pip install django djangorestframework django-cors-headers requests geopy mysqlclient
```
> *Note: If using SQLite locally instead of MySQL, `mysqlclient` is not required once `DATABASES` in `Backend/core/settings.py` is pointed to `django.db.backends.sqlite3`.*

Configure environment variables (recommended before running):
- `AI_API_KEY` — OpenRouter API key for AgriBot (`openai/gpt-oss-120b:free`)
- `AI_ENDPOINT_URL` — Optional custom OpenAI-compatible endpoint (defaults to OpenRouter)
- `OPENAI_API_KEY` — OpenAI API key for Whisper audio transcription (`/api/chat/transcribe/`)

Run migrations and start the API server:

```bash
python manage.py migrate
python manage.py runserver
```

The backend API will be available at `http://127.0.0.1:8000/`.

### 2. Web Frontend Setup (React + Vite)

```bash
cd "projet memoire test"
npm install
npm run dev
```

The web app will run at `http://localhost:5173/`.

### 3. Mobile App Setup (Expo / React Native)

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with **Expo Go** or launch on an Android/iOS simulator.

### 4. IoT Livestock Simulator (Optional)

To simulate real-time GPS updates and rapid-movement alerts for a registered animal:

```bash
cd Backend
python simulator.py
```
*(Update `TOKEN` and `ANIMAL_ID` in `Backend/simulator.py` to match an authenticated farmer/admin token and an existing animal record.)*

---

## API Endpoints Overview

| Prefix | Module | Purpose |
| :--- | :--- | :--- |
| `/users/` | `users` | Authentication, role signup, profile management, admin user validation & market analytics |
| `/api/products/` | `products` | Categories, farmer produce CRUD, official prices, product search & reviews |
| `/api/orders/` | `orders` | Order checkout (Chargily), webhooks, farmer/buyer/transporter stats & delivery missions |
| `/api/iot/` | `iot` | RFID animal lookup, CRUD, GPS location updates & suspicious movement detection |
| `/api/chat/` | `chat_assistant` | AgriBot RAG chat (`POST /api/chat/`) & Whisper audio transcription (`POST /api/chat/transcribe/`) |
| `/api/finance/` | `finance` | Farmer expense tracking & buyer stock management |
| `/api/complaints/` | `complaints` | Complaint submission & administrative resolution |
| `/api/notifications/` | `notifications` | User notifications & read-state management |

---

## Documentation & Thesis Report

- **System & AI Deep Dive**: [AGRIBOT_SYSTEM_DOCUMENTATION.md](./AGRIBOT_SYSTEM_DOCUMENTATION.md)
- **AI System Guide**: [Backend/AGRIGOV_GUIDE.md](./Backend/AGRIGOV_GUIDE.md)
- **Full Thesis Document**: [Memoire Report latest verion.pdf](./Memoire%20Report%20latest%20verion.pdf)
