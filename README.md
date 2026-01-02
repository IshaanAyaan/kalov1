# Kalo

Kalo is a polished Next.js experience that translates pantry photos into normalized inventory snapshots with Google Gemini, then compares runs to highlight what is present, low, missing, or new.

## Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS for styling
- Google Gemini via `@google/generative-ai`
- Zod for data contracts
- `idb-keyval` for lightweight client caching
- JSON file persistence in `/data` during development (switchable to in-memory for serverless)

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set your Gemini API key. The app will look for `GEMINI_API_KEY`, but also accepts `GOOGLE_API_KEY`, `GOOGLE_GENAI_API_KEY`, or `API_KEY` for convenience. Optionally provide `GEMINI_MODEL` (comma-separated to set an ordered preference) and/or `GEMINI_API_ENDPOINT` to point at a custom endpoint. Alternatively, drop a `key.env` file in the project root with the same variables and it will be loaded automatically:

   ```bash
   cp .env.example .env.local
   # then edit .env.local to include GEMINI_API_KEY
   ```

3. Run the development server:

   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:3000`.

## Workflow Overview

1. Capture or upload pantry photos.
2. The `/api/process` route sends images to Gemini, which returns a strict inventory snapshot JSON validated by Zod.
3. Review and optionally edit parsed items.
4. Run `/api/compare` to diff the current snapshot against a previous run, producing present/low/missing/new lists with deltas.
5. Optional: call `/api/restock` (UI does this automatically on the results screen) to build a restock plan with nearby price checks and meal ideas based on low or missing items.
6. Optional: call `/api/meals` to fetch “cook now” recipe suggestions powered by the pantry items you currently have on hand.

## Restock planner

- The `/api/restock` endpoint inspects the latest and previous snapshots to spot items that are missing, below the low-threshold, or trending down fast.
- It queries lightweight price providers (live scrape of ASDA via the Jina proxy plus a local reference catalogue) to surface the cheapest options near the captured location.
- It fetches quick recipe ideas from TheMealDB using the at-risk ingredients so users can decide what to cook once they restock.
- Frontend integration lives on the results page and performs an optional geolocation request to personalise deal distances; it gracefully falls back when location access is denied.

## Pantry meal ideas

- The `/api/meals` endpoint focuses on what you already have: it filters well-stocked items from the current snapshot, hits TheMealDB for matching recipes, and returns a concise meal plan.
- The results screen now includes a “What to cook now” card that surfaces those meals by default, with a retry button if you want to refresh suggestions.

## Security Notes

- The Gemini API key lives only in server-side code; requests are rejected if `GEMINI_API_KEY` is not set.
- No keys or snapshots are sent to the client unless explicitly downloaded.

## Customization

- Adjust the Gemini system prompt in `lib/gemini.ts` to tune extraction fidelity.
- Tailwind theme tweaks live in `tailwind.config.ts`.
- Replace the development file store by swapping the `readSnapshot`/`writeSnapshot` implementations in `lib/fsstore.ts` or set `DATA_STORE=memory` for serverless deployments.

## Scripts

- `npm run dev` — start Next.js dev server
- `npm run build` — production build
- `npm run start` — run the production build
- `npm run lint` — run Next lint

## License

MIT © Kalo contributors
