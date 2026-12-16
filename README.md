# ReelRecipes

**Learn to cook from the videos you love.** Paste a YouTube, TikTok or Instagram Reels link (or upload a clip) and ReelRecipes turns it into a clear, step-by-step recipe built for beginner cooks. Save it, cook it in a distraction-free cook mode, then share a photo of how it turned out with the community.

![ReelRecipes feed](docs/screenshot.jpg)

## Features

**Video → recipe**
- Paste a link (YouTube, TikTok, Instagram Reels) or upload a video file
- YouTube captions or Whisper transcription, then an LLM writes a structured recipe: ingredients with amounts, short numbered steps, timers, difficulty, total time and a beginner tip
- Real food photos on every card: the source video's thumbnail first, then a stock photo of the dish (Pexels, optional), then TheMealDB. A designed tile covers the rare case where nothing is found.

**Built for beginners**
- Difficulty and total time on every recipe, plus "Beginner friendly" and "Under 30 min" filters
- **Cook mode**: full-screen, one step at a time, keyboard navigation, built-in step timers with an alarm, ingredient drawer, and the screen kept awake
- Ingredient checklist with servings scaling, and a shopping list that collects only what you're missing

**Social**
- Email + password accounts (Supabase Auth) with public profiles
- Community feed (Discover / Following), likes, comments, saves and follows
- **"I cooked this"** posts with your own photo, shown on the recipe and your profile
- Recipes are private until you choose "Share to community"

**Guest mode, enforced server-side**
- Anyone can try **3 extractions** without an account. The count lives in Postgres, keyed by an httpOnly device cookie *and* a salted IP hash, so clearing storage or using a private window won't reset it.
- Guest recipes are kept on the device and moved into the new account on sign-up.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router, lucide-react |
| Backend | Node.js + Express |
| Database / Auth / Storage | Supabase (Postgres + RLS, Auth, Storage) |
| AI | Groq (free; gpt-oss-120b + Whisper) or OpenAI (gpt-4.1-mini + Whisper) via the OpenAI SDK |
| Images | YouTube / TikTok thumbnails, Pexels (optional), TheMealDB |

## Architecture

```
Browser (React) ──── Supabase JS (anon key + user JWT) ────► Postgres (RLS) / Storage
      │
      └─ /api/extract ─► Express ─► transcript (captions / Whisper)
                                 ─► LLM → normalised recipe JSON
                                 ─► image finder (thumbnail → Pexels → TheMealDB)
                                 ─► insert as the user (their JWT, so RLS applies)
                                    or, for guests, check & record usage via a
                                    SECURITY DEFINER RPC guarded by a server secret
```

- All social reads and writes go straight from the browser to Supabase, and Row Level Security decides what each user can see and change. Recipes are visible to their owner or, once shared, to everyone. Likes, comments, saves and cook posts follow the recipe's visibility.
- The backend never holds a service-role key. It calls Supabase as the signed-in user, or as anon for the guest-limit RPC.
- Guest usage lives in a `private` schema that the API doesn't expose. Only `public.guest_extraction_status()` can reach it, and that function checks the backend's secret first.

```
reelrecipes/
├── frontend/src/
│   ├── components/   # AppShell, RecipeCard, ExtractPanel, Comments, CookPosts, ui/
│   ├── context/      # Auth, auth-prompt modal, toasts
│   ├── hooks/        # reactions, shopping list, timers, guest recipes
│   ├── lib/          # supabase client, API client, data queries, formatting
│   └── pages/        # Home, RecipePage, CookMode, Profile, Kitchen, Auth
├── backend/
│   ├── src/          # routes/extract, services/{ai,extractor,transcript,images,guest}
│   └── scripts/      # seed.mjs, test-guest-limit.mjs
└── supabase/
    ├── schema.sql    # original base schema
    ├── migrations/   # social platform, hardening, storage policies (run in order)
    └── seed-users.sql
```

## Getting started

### 1. Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) project (the free tier works)
- An AI key: a free [Groq key](https://console.groq.com/keys) (recommended), or an OpenAI key

### 2. Install
```bash
git clone https://github.com/emmanuel00111/reelrecipes.git
cd reelrecipes
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Fill in both `.env` files. The comments in each file say where every value comes from.

### 3. Database
In the Supabase **SQL Editor**, run these in order:
1. `supabase/schema.sql`
2. every file in `supabase/migrations/`, oldest first

Then register the guest-limit secret. The database stores only its hash:
```sql
insert into private.settings (key, value)
values ('guest_secret_sha256', encode(extensions.digest('<your GUEST_LIMIT_SECRET>', 'sha256'), 'hex'))
on conflict (key) do update set value = excluded.value;
```

### 4. Demo data (optional)
```bash
npm run seed:users-sql --workspace=backend   # regenerates supabase/seed-users.sql
```
Run `supabase/seed-users.sql` in the SQL Editor to create the demo cooks, then:
```bash
npm run seed --workspace=backend             # 14 recipes, follows, likes, comments, cook posts
```
Log in as `demo@demo.reelrecipes.app`. The demo password is in `supabase/seed-users.sql`.

### 5. Run
```bash
npm run dev
```
- App: http://localhost:5173 (Vite proxies `/api` to the backend)
- API: http://localhost:3001 (`/api/health` reports whether AI and Supabase are configured)

> **Email confirmation**: Supabase confirms sign-ups by email by default. For local testing, sign up with a real inbox, or turn off *Authentication → Providers → Email → Confirm email*.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Frontend and backend together |
| `npm run build` | Production build of the frontend |
| `npm run seed --workspace=backend` | Seed demo recipes and social activity |
| `npm run test:guest-limit --workspace=backend` | End-to-end check that guests are stopped after 3 extractions, even with a new cookie |

## API

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Shows whether AI and Supabase are configured |
| GET | `/api/extract/usage` | Guest usage (`used`, `limit`, `remaining`) |
| POST | `/api/extract` | `{ url, hint? }` → recipe. Saved when signed in, otherwise returned for the device. |
| POST | `/api/extract/upload` | multipart `file` (+ `hint`) → recipe via Whisper |

Send `Authorization: Bearer <supabase access token>` to extract as a signed-in user. Guests get `403 GUEST_LIMIT` after 3 extractions.

## Platform support

| Platform | Transcript | Notes |
|---|---|---|
| YouTube | Captions (`youtube-transcript`) | Thumbnail used as the recipe photo |
| TikTok | Title + your pasted caption | oEmbed thumbnail when available |
| Instagram Reels | Your pasted caption | Paste the caption for best results |
| Uploaded video | Whisper | Up to 25 MB |

## Deployment (Render)
`render.yaml` is a Render Blueprint that deploys the API (free web service) and the frontend (static site) together:

1. Render dashboard → **New → Blueprint** → choose this repo.
2. Enter the secrets it asks for: `GROQ_API_KEY`, `GUEST_LIMIT_SECRET` (the same value whose hash is in `private.settings`), and optionally `PEXELS_API_KEY`.
3. If Render gives a service a different URL than the one in `render.yaml`, update `FRONTEND_URL` (API) and `VITE_API_URL` (frontend), then redeploy.
4. In Supabase → **Authentication → URL Configuration**, set the Site URL to the frontend URL and add `<frontend URL>/**` to Redirect URLs.

The free API sleeps after 15 minutes idle, so the first request after that takes about 30 seconds.

## License
MIT
