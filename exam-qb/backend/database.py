"""
All Supabase/Postgres interactions.
Uses the service-role client (bypasses RLS) — called only from the backend.
RLS still protects direct client access from the frontend.
"""
from supabase import create_client, Client
from config import get_settings
from typing import Optional


def _db() -> Client:
    s = get_settings()
    return create_client(s.supabase_url, s.supabase_service_role_key)


# ── Sources ──────────────────────────────────────────────────────────────────

def create_source(user_id: str, file_name: str, storage_path: str,
                  paper_info: dict, total_pages: int) -> dict:
    row = {
        "user_id":      user_id,
        "file_name":    file_name,
        "storage_path": storage_path,
        "school":       paper_info.get("school"),
        "subject":      paper_info.get("subject"),
        "paper":        paper_info.get("paper"),
        "year":         paper_info.get("year"),
        "total_pages":  total_pages,
        "status":       "processing",
    }
    res = _db().table("sources").insert(row).execute()
    return res.data[0]


def update_source_status(source_id: str, status: str, error: str = None):
    update = {"status": status}
    if error:
        update["error_message"] = error
    _db().table("sources").update(update).eq("id", source_id).execute()


def get_sources(user_id: str) -> list[dict]:
    res = (_db().table("sources")
           .select("*")
           .eq("user_id", user_id)
           .order("created_at", desc=True)
           .execute())
    return res.data


def delete_source(source_id: str, user_id: str):
    _db().table("sources").delete().eq("id", source_id).eq("user_id", user_id).execute()


# ── Topics ───────────────────────────────────────────────────────────────────

def get_or_create_topic(name: str) -> str:
    """Return topic UUID, creating if needed."""
    res = _db().table("topics").select("id").eq("name", name).execute()
    if res.data:
        return res.data[0]["id"]
    ins = _db().table("topics").insert({"name": name}).execute()
    return ins.data[0]["id"]


# ── Questions ─────────────────────────────────────────────────────────────────

def insert_question(user_id: str, source_id: str, q: dict,
                    image_path: Optional[str] = None) -> dict:
    row = {
        "user_id":         user_id,
        "source_id":       source_id,
        "question_number": q["question_number"],
        "marks":           q.get("marks"),
        "text":            q["text"],
        "has_image":       bool(q.get("has_image")),
        "image_path":      image_path,
        "difficulty":      q.get("difficulty"),
        "page_number":     q.get("page_number"),
    }
    res = _db().table("questions").insert(row).execute()
    return res.data[0]


def link_topics(question_id: str, topic_names: list[str]):
    for name in topic_names:
        tid = get_or_create_topic(name)
        _db().table("question_topics").upsert(
            {"question_id": question_id, "topic_id": tid}
        ).execute()


def insert_answer(question_id: str, a: dict, image_path: Optional[str] = None):
    row = {
        "question_id":  question_id,
        "answer_text":  a.get("answer_text"),
        "steps":        a.get("steps", []),
        "has_image":    bool(a.get("has_image")),
        "image_path":   image_path,
    }
    _db().table("answers").upsert(row, on_conflict="question_id").execute()


# ── Query ─────────────────────────────────────────────────────────────────────

def query_questions(
    user_id:   str,
    search:    Optional[str]       = None,
    topics:    Optional[list[str]] = None,
    difficulty:Optional[list[str]] = None,
    source_ids:Optional[list[str]] = None,
    page:      int = 1,
    page_size: int = 30,
) -> tuple[list[dict], int]:
    """
    Query questions_full view with optional filters.
    Returns (items, total_count).
    """
    q = (_db().table("questions_full")
         .select("*", count="exact")
         .eq("user_id", user_id))

    if search:
        q = q.ilike("text", f"%{search}%")
    if difficulty:
        q = q.in_("difficulty", difficulty)
    if source_ids:
        q = q.in_("source_id", source_ids)

    # Topic filter: post-filter in Python (array contains)
    offset = (page - 1) * page_size
    q = q.order("created_at", desc=True).range(offset, offset + page_size - 1)
    res = q.execute()

    items = res.data or []
    total = res.count or 0

    if topics:
        items = [r for r in items if any(t in (r.get("topics") or []) for t in topics)]

    return items, total


def get_question(question_id: str, user_id: str) -> Optional[dict]:
    res = (_db().table("questions_full")
           .select("*")
           .eq("id", question_id)
           .eq("user_id", user_id)
           .execute())
    return res.data[0] if res.data else None


def get_all_topics(user_id: str) -> list[str]:
    """Return all topic names used by this user's questions."""
    res = (_db().rpc("get_user_topics", {"uid": user_id}).execute()
           if False else  # RPC not set up — use join instead
           _db().table("question_topics")
           .select("topics(name), questions!inner(user_id)")
           .eq("questions.user_id", user_id)
           .execute())
    names = set()
    for row in res.data or []:
        t = row.get("topics")
        if isinstance(t, dict):
            names.add(t["name"])
        elif isinstance(t, str):
            names.add(t)
    return sorted(names)
