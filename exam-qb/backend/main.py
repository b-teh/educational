"""
FastAPI backend for Exam Question Bank.

Auth flow:
  - Frontend logs in via Supabase client (email/password or OAuth)
  - Every request sends the Supabase JWT as  Authorization: Bearer <token>
  - Backend verifies the JWT by calling Supabase /auth/v1/user
  - Extracted user_id is used for all DB operations (RLS enforced at DB level too)
"""
import asyncio
import uuid
from typing import Optional

from fastapi import FastAPI, Depends, File, HTTPException, Query, UploadFile, status, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

import httpx

import database as db
import storage
from config import get_settings
from extractor import extract_from_pdf_bytes
from models import ProcessStatusOut, QuestionListOut, QuestionOut, SourceOut, AnswerOut

settings = get_settings()
app = FastAPI(title="Exam Question Bank API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

bearer_scheme = HTTPBearer()


# ── Auth dependency ───────────────────────────────────────────────────────────

async def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> dict:
    """Verify the Supabase JWT and return the user dict."""
    token = creds.credentials
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{settings.supabase_url}/auth/v1/user",
            headers={
                "Authorization": f"Bearer {token}",
                "apikey": settings.supabase_service_role_key,
            },
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    return resp.json()


# ── Background processing ─────────────────────────────────────────────────────

def _process_pdf(source_id: str, user_id: str, pdf_bytes: bytes, file_name: str):
    """
    Runs in a thread-pool thread (FastAPI BackgroundTasks).
    1. Extract questions + answers via Claude Vision
    2. Upload diagram crops to Supabase Storage
    3. Insert everything into DB
    4. Mark source as done (or error)
    """
    try:
        result = extract_from_pdf_bytes(pdf_bytes)

        # Build a lookup from question_number → question DB row
        q_map: dict[str, str] = {}  # question_number → question_id

        for q_data in result.questions:
            # Upload diagram crop if present
            img_path = None
            if q_data.get("image_bytes"):
                q_id_tmp = str(uuid.uuid4())
                img_path = storage.upload_image(user_id, q_id_tmp, q_data["image_bytes"])

            row = db.insert_question(user_id, source_id, q_data, image_path=img_path)
            q_id = row["id"]
            q_map[q_data["question_number"]] = q_id

            # Link topics
            if q_data.get("topics"):
                db.link_topics(q_id, q_data["topics"])

        # Insert answers
        for a_data in result.answers:
            q_num = a_data.get("question_number")
            q_id  = q_map.get(q_num)
            if not q_id:
                continue  # couldn't match

            img_path = None
            if a_data.get("image_bytes"):
                a_img_id = str(uuid.uuid4())
                img_path = storage.upload_image(user_id, f"ans_{a_img_id}", a_data["image_bytes"])

            db.insert_answer(q_id, a_data, image_path=img_path)

        # Update paper info on source if Claude found it
        if result.paper_info:
            db.update_source_status(source_id, "done")
        else:
            db.update_source_status(source_id, "done")

    except Exception as exc:
        db.update_source_status(source_id, "error", error=str(exc))


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"ok": True}


# ── Upload ────────────────────────────────────────────────────────────────────

@app.post("/api/upload", response_model=ProcessStatusOut)
async def upload_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are accepted")

    user_id   = user["id"]
    source_id = str(uuid.uuid4())
    pdf_bytes = await file.read()

    # 1. Upload raw PDF to Supabase Storage immediately
    storage_path = storage.upload_pdf(user_id, source_id, pdf_bytes)

    # 2. Create DB source row (status=processing)
    db.create_source(
        user_id      = user_id,
        file_name    = file.filename,
        storage_path = storage_path,
        paper_info   = {},
        total_pages  = 0,
    )
    # Patch the ID since create_source generates a new uuid — redo with explicit id
    # (simpler: just use source_id we control)
    # Re-insert with explicit ID via raw upsert:
    from supabase import create_client
    supa = create_client(settings.supabase_url, settings.supabase_service_role_key)
    supa.table("sources").delete().eq("storage_path", storage_path).execute()
    supa.table("sources").insert({
        "id":           source_id,
        "user_id":      user_id,
        "file_name":    file.filename,
        "storage_path": storage_path,
        "status":       "processing",
    }).execute()

    # 3. Kick off background extraction
    background_tasks.add_task(_process_pdf, source_id, user_id, pdf_bytes, file.filename)

    return ProcessStatusOut(
        source_id = source_id,
        status    = "processing",
        message   = "PDF uploaded — extraction running in background",
    )


# ── Sources ───────────────────────────────────────────────────────────────────

@app.get("/api/sources", response_model=list[SourceOut])
async def list_sources(user: dict = Depends(get_current_user)):
    rows = db.get_sources(user["id"])
    return [SourceOut(**r) for r in rows]


@app.delete("/api/sources/{source_id}", status_code=204)
async def delete_source(source_id: str, user: dict = Depends(get_current_user)):
    db.delete_source(source_id, user["id"])


# ── Questions ─────────────────────────────────────────────────────────────────

def _resolve_signed_urls(row: dict) -> dict:
    """Attach short-lived signed URLs for any image paths."""
    if row.get("image_path"):
        try:
            row["image_url"] = storage.image_signed_url(row["image_path"])
        except Exception:
            row["image_url"] = None
    else:
        row["image_url"] = None

    if row.get("answer_image_path"):
        try:
            row["answer_image_url"] = storage.image_signed_url(row["answer_image_path"])
        except Exception:
            row["answer_image_url"] = None
    else:
        row["answer_image_url"] = None
    return row


def _to_question_out(row: dict) -> QuestionOut:
    row = _resolve_signed_urls(row)
    answer = None
    if row.get("answer_text") or row.get("answer_steps"):
        answer = AnswerOut(
            answer_text      = row.get("answer_text"),
            answer_steps     = row.get("answer_steps") or [],
            answer_has_image = row.get("answer_has_image", False),
            answer_image_url = row.get("answer_image_url"),
        )
    return QuestionOut(
        id              = row["id"],
        source_id       = row["source_id"],
        question_number = row["question_number"],
        marks           = row.get("marks"),
        text            = row["text"],
        has_image       = row.get("has_image", False),
        image_url       = row.get("image_url"),
        difficulty      = row.get("difficulty"),
        page_number     = row.get("page_number"),
        created_at      = row["created_at"],
        school          = row.get("school"),
        subject         = row.get("subject"),
        paper           = row.get("paper"),
        year            = row.get("year"),
        source_name     = row.get("source_name", ""),
        topics          = row.get("topics") or [],
        answer          = answer,
    )


@app.get("/api/questions", response_model=QuestionListOut)
async def list_questions(
    search:      Optional[str]       = Query(None),
    topics:      Optional[list[str]] = Query(None),
    difficulty:  Optional[list[str]] = Query(None),
    source_ids:  Optional[list[str]] = Query(None),
    page:        int                 = Query(1, ge=1),
    page_size:   int                 = Query(30, ge=1, le=100),
    user: dict = Depends(get_current_user),
):
    items, total = db.query_questions(
        user_id    = user["id"],
        search     = search,
        topics     = topics,
        difficulty = difficulty,
        source_ids = source_ids,
        page       = page,
        page_size  = page_size,
    )
    return QuestionListOut(items=[_to_question_out(r) for r in items], total=total)


@app.get("/api/questions/{question_id}", response_model=QuestionOut)
async def get_question(question_id: str, user: dict = Depends(get_current_user)):
    row = db.get_question(question_id, user["id"])
    if not row:
        raise HTTPException(404, "Question not found")
    return _to_question_out(row)


# ── Topics ────────────────────────────────────────────────────────────────────

@app.get("/api/topics", response_model=list[str])
async def list_topics(user: dict = Depends(get_current_user)):
    return db.get_all_topics(user["id"])


# ── Source status poll ────────────────────────────────────────────────────────

@app.get("/api/sources/{source_id}/status", response_model=ProcessStatusOut)
async def source_status(source_id: str, user: dict = Depends(get_current_user)):
    rows = db.get_sources(user["id"])
    row  = next((r for r in rows if str(r["id"]) == source_id), None)
    if not row:
        raise HTTPException(404, "Source not found")
    return ProcessStatusOut(
        source_id = source_id,
        status    = row["status"],
        message   = row.get("error_message") or "",
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
