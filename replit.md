# VideoStream - YouTube-Like Video Browser

## Overview

A YouTube-like video browsing app with:
- Real YouTube video embeds via iFrame API
- Infinite scroll auto-fetch on home/search pages
- Category filtering across all pages
- Search with live results
- Trending page with rankings
- Watch page with full YouTube embed player + related videos
- Platform stats overview
- Dark theme by default

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (zod/v4), drizzle-zod
- **API codegen**: Orval (from OpenAPI spec)
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui
- **HTTP client**: Axios (backend)
- **State/Data**: TanStack Query + Orval-generated hooks

## Architecture

### Frontend (artifacts/youtube-clone)
- Pages: Home, Trending, Search, Watch, Categories
- Infinite scroll via IntersectionObserver
- Video cards with thumbnails, view counts, relative time
- YouTube embed iframe in watch page
- Category filter chips

### Backend (artifacts/api-server)
- Express API server at /api
- YouTube Data API v3 integration (requires YOUTUBE_API_KEY env var)
- Falls back to curated mock data when API key not set
- Routes: /api/videos, /api/search, /api/trending, /api/categories, /api/stats, /api/videos/:id, /api/videos/:id/related

### Adding Real YouTube API
Set the environment variable `YOUTUBE_API_KEY` to a YouTube Data API v3 key to get live data.
Without a key, the app uses a curated list of popular videos as mock data.

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/youtube-clone run dev` — run frontend locally
