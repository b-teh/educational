# Exam Question Bank

AI-powered exam paper ingestion with Supabase storage, auth, and database.

## Architecture

```
Browser (React + Vite)
  │  Supabase Auth (JWT)
  │  Direct Supabase Storage upload for progress tracking
  ▼
FastAPI backend (Python)
  │  Verifies JWT via Supabase Auth API
  │  Runs extraction in background thread
  │  Claude Vision → question segmentation + LaTeX + diagram crops
  │  Uploads crops to Supabase Storage
  │  Writes to Postgres via Supabase client (service role)
  ▼
Supabase
  ├─ Auth          — email/password, sessions
  ├─ Postgres      — sources, questions, topics, answers (RLS enforced)
  └─ Storage       — exam-pdfs bucket + question-images bucket (private)
```

## Prerequisites

- Python 3.11+, Node 18+
- `poppler-utils` system package (`brew install poppler` / `apt install poppler-utils`)
- Supabase project (free tier works)
- Anthropic API key

## 1 · Supabase setup

1. Create a new Supabase project at https://supabase.com
2. In **SQL Editor**, paste and run `supabase/migrations/001_initial_schema.sql`
3. In **Storage → Buckets**, create two **private** buckets:
   - `exam-pdfs`
   - `question-images`
4. For each bucket, add these **Storage policies** (via the Policies tab):

   ```sql
   -- SELECT / INSERT / DELETE for both buckets:
   (auth.uid()::text = (storage.foldername(name))[1])
   ```
5. Copy your **Project URL**, **anon key**, and **service_role key** from
   Settings → API.

## 2 · Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env:
#   SUPABASE_URL=https://xxx.supabase.co
#   SUPABASE_SERVICE_ROLE_KEY=eyJ...
#   ANTHROPIC_API_KEY=sk-ant-...
#   CORS_ORIGINS=http://localhost:5173

python main.py
# → http://localhost:8000
```

## 3 · Frontend

```bash
cd frontend
npm install

cp .env.example .env
# Edit .env:
#   VITE_SUPABASE_URL=https://xxx.supabase.co
#   VITE_SUPABASE_ANON_KEY=eyJ...   ← anon key, NOT service role
#   VITE_API_URL=http://localhost:8000

npm run dev
# → http://localhost:5173
```

## Production deployment

### Backend (e.g. Railway, Render, Fly.io)
```bash
pip install gunicorn
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```
Set all env vars in your platform's dashboard.
Set `CORS_ORIGINS=https://your-frontend-domain.com`.

### Frontend (e.g. Vercel, Netlify)
```bash
npm run build   # outputs to dist/
```
Set `VITE_API_URL=https://your-backend-domain.com` before building.
Deploy the `dist/` folder as a static site.

## Key design decisions

| Decision | Reasoning |
|---|---|
| Service role key **backend only** | Frontend only holds the anon key; service role never exposed to browser |
| RLS on all tables | Even if someone gets the anon key, they can only access their own rows |
| Background extraction | PDFs can take 30–120s to process; upload returns immediately, UI polls `/status` |
| Signed URLs | Diagram images are private; backend generates short-lived signed URLs per request |
| `pdf2image` + Claude Vision | Handles vector-drawn diagrams (graphs, asymptotes) that `pdfimages` misses |
| `pg_trgm` index | Fast `ILIKE` search on question text without a separate search service |

## File layout

```
exam-qb/
├── supabase/
│   └── migrations/001_initial_schema.sql
├── backend/
│   ├── main.py          FastAPI app + all routes
│   ├── extractor.py     PDF rasterisation + Claude Vision extraction
│   ├── database.py      All Supabase/Postgres queries
│   ├── storage.py       Supabase Storage upload/download/signed-URL helpers
│   ├── models.py        Pydantic response models
│   ├── config.py        Settings (pydantic-settings + .env)
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── package.json
    ├── .env.example
    └── src/
        ├── main.jsx
        ├── App.jsx             Root layout + tab navigation
        ├── index.css
        ├── lib/
        │   ├── supabase.js     Supabase client + getToken()
        │   └── api.js          All fetch calls to FastAPI backend
        ├── hooks/
        │   ├── useAuth.js      Auth state + signIn/signUp/signOut
        │   └── useQuestions.js Questions + topics + sources fetch/filter
        ├── pages/
        │   └── AuthPage.jsx    Sign in / sign up form
        └── components/
            ├── MathRenderer.jsx   KaTeX inline LaTeX renderer
            ├── UploadPanel.jsx    Drag-drop + XHR progress + status polling
            ├── FilterSidebar.jsx  Topic/difficulty/source filter chips
            ├── QuestionCard.jsx   Question list item
            └── QuestionDetail.jsx Full question + worked answer panel
```
