# Concurrent vs Sequential Frontend

A Next.js telemetry dashboard that compares **sequential** and **concurrent** backend execution patterns in real time.

The app calls two API routes from a Go backend and visualizes:
- total round-trip time (frontend + network + backend)
- backend execution time
- per-run comparison results
- batch statistics across multiple runs

## Live Data Sources

The UI fetches from:
- `https://concurrency-golang.vercel.app/sequential`
- `https://concurrency-golang.vercel.app/concurrent`

Each response contains posts, quotes, todos, and a duration value used for performance analysis.

## Features

- Side-by-side sequential vs concurrent telemetry panels
- Automatic fetch on first load
- Manual refresh (`Re-Initialize`)
- Batch runner (1-50 runs)
- Average/min/max metrics for frontend and backend timings
- Delta indicator highlighting concurrency gains

## Tech Stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS v4 + shadcn/ui styling utilities
- Lucide icons

## Getting Started

### 1) Install dependencies

```bash
npm install
```

### 2) Run locally

```bash
npm run dev
```

Open `http://localhost:3000`.

## Available Scripts

```bash
npm run dev    # start development server
npm run build  # production build
npm run start  # run production server
npm run lint   # run ESLint
```

## Project Structure

- `app/page.tsx` – main telemetry dashboard and batch logic
- `app/layout.tsx` – global layout, fonts, metadata
- `app/globals.css` – theme and custom dashboard styling
- `components/ui/*` – shared UI primitives
- `lib/utils.ts` – utility helpers

## Notes

- The project depends on the remote backend endpoints above for comparison data.
- Build/lint state can be affected by local environment restrictions (for example blocked external font fetches).
