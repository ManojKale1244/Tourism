# Havena — Smart Tourism Website

A responsive smart tourism web application built with **HTML**, **CSS**, **vanilla JavaScript**, **Node.js**, and **Express**. Visitors can discover curated destinations by category, pace, or keyword, explore a sample day itinerary, and submit validated trip inquiries.

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher (includes `npm`)
- Local [MongoDB](https://www.mongodb.com/try/download/community) running on `mongodb://127.0.0.1:27017` (override with `MONGODB_URI` and `MONGODB_DB` environment variables)

## Installation & Run

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the Express server:
   ```bash
   npm start
   ```

3. Open your browser to:
   ```
   http://localhost:3000
   ```

## Project Structure

- `server.js` — Express server serving static frontend files and JSON API endpoints (`GET /api/destinations`, `GET /api/destinations/:slug`, `GET /api/inquiries`, `POST /api/inquiries`, `GET /api/health`).
- `data/destinations.json` — Curated destination dataset across **Nature**, **Culture**, **Food**, and **Adventure**.
- MongoDB (`havena_tourism.inquiries`) — Local MongoDB collection storing submitted trip inquiries.
- `public/index.html` — Semantic HTML5 page structure.
- `public/styles.css` — Responsive CSS Grid & Flexbox layout with `prefers-reduced-motion` support and keyboard `:focus-visible` states.
- `public/app.js` — Modular vanilla JavaScript for API fetching, filtering, modal details, and form validation.

## Replacing Local Storage with a Database

In `server.js`, destination reading and inquiry persistence are isolated in `readDestinations()`, `readInquiries()`, and `writeInquiries()`. To use PostgreSQL, SQLite, or MongoDB later, replace those helper functions with async database queries while keeping the API routes and JSON response formats unchanged.
