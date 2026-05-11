"""
PDF → questions pipeline using Claude Vision.

Steps:
  1. Rasterise every page to a PNG (via pdf2image / pdftoppm)
  2. Send page images to Claude with a structured extraction prompt
  3. Parse the JSON response into question dicts
  4. Crop diagram regions and return as bytes blobs
"""
import base64
import io
import json
import re
import tempfile
import os
from pathlib import Path
from typing import Any

import anthropic
from pdf2image import convert_from_bytes
from PIL import Image

from config import get_settings

DPI = 150          # balance of quality vs token cost
MAX_PAGES = 80     # safety ceiling


# ── Claude prompt ─────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are an expert at parsing Singapore A-level (H2) Mathematics and Science exam papers.
Your job is to extract every question from the page images provided and return structured JSON.

Rules:
- Use \\( ... \\) for ALL inline LaTeX math (never plain text for equations).
- Capture the FULL question text including all sub-parts that appear on the SAME page.
- If a question continues onto the next page, note that in the text with "[continues]".
- For diagrams/graphs: set has_image=true and describe the image precisely in image_description.
- Estimate difficulty: Easy (recall/routine), Medium (multi-step), Hard (non-routine/proof).
- topics must come from the H2 Math syllabus: Inequalities, Functions, Graphs & Transformations,
  Sequences & Series, Vectors, Complex Numbers, Calculus, Integration, Differential Equations,
  Permutations & Combinations, Probability, Discrete Random Variables, Normal Distribution,
  Sampling & Hypothesis Testing, Correlation & Regression.
- Return ONLY valid JSON, no markdown fences, no preamble.
"""

EXTRACTION_PROMPT = """Extract all questions visible on these exam paper page(s).

Return this exact JSON shape:
{
  "paper_info": {
    "school": "string or null",
    "subject": "string or null",
    "paper": "Paper 1 or Paper 2 or null",
    "year": integer or null
  },
  "questions": [
    {
      "question_number": "1(a)",
      "marks": 3,
      "text": "Full question text with \\\\(...\\\\) LaTeX",
      "has_image": false,
      "image_description": null,
      "image_bbox": null,
      "topics": ["Topic1"],
      "difficulty": "Easy|Medium|Hard",
      "answer_text": "Final answer or null if not visible",
      "answer_steps": []
    }
  ]
}

image_bbox should be [x1_percent, y1_percent, x2_percent, y2_percent] as percentage of page
dimensions (0-100) when has_image is true, else null.
"""

ANSWER_PROMPT = """These pages contain the worked solutions / mark scheme for an exam paper.

For each solution visible, return JSON:
{
  "answers": [
    {
      "question_number": "1(a)",
      "answer_text": "Final answer with \\\\(...\\\\) LaTeX",
      "steps": ["Step 1 ...", "Step 2 ..."],
      "has_image": false,
      "image_bbox": null
    }
  ]
}

Return ONLY valid JSON, no markdown fences.
"""


# ── Helpers ───────────────────────────────────────────────────────────────────

def _encode_image(pil_img: Image.Image) -> str:
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG")
    return base64.standard_b64encode(buf.getvalue()).decode()


def _crop_region(pil_img: Image.Image, bbox_pct: list[float]) -> bytes:
    """Crop image using percentage bounding box [x1,y1,x2,y2]."""
    w, h = pil_img.size
    x1 = int(bbox_pct[0] / 100 * w)
    y1 = int(bbox_pct[1] / 100 * h)
    x2 = int(bbox_pct[2] / 100 * w)
    y2 = int(bbox_pct[3] / 100 * h)
    # Add a small margin
    margin = 10
    x1, y1 = max(0, x1 - margin), max(0, y1 - margin)
    x2, y2 = min(w, x2 + margin), min(h, y2 + margin)
    crop = pil_img.crop((x1, y1, x2, y2))
    buf = io.BytesIO()
    crop.save(buf, format="PNG")
    return buf.getvalue()


def _call_claude(client: anthropic.Anthropic, images: list[Image.Image], prompt: str) -> dict:
    content = []
    for img in images:
        content.append({
            "type": "image",
            "source": {"type": "base64", "media_type": "image/png", "data": _encode_image(img)},
        })
    content.append({"type": "text", "text": prompt})

    response = client.messages.create(
        model="claude-opus-4-5",
        max_tokens=4096,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": content}],
    )
    raw = response.content[0].text.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    return json.loads(raw)


# ── Public API ────────────────────────────────────────────────────────────────

class ExtractionResult:
    def __init__(self):
        self.paper_info: dict = {}
        # list of dicts: question fields + optional 'image_bytes' key
        self.questions: list[dict] = []
        # list of dicts: answer fields
        self.answers: list[dict] = []


def extract_from_pdf_bytes(pdf_bytes: bytes) -> ExtractionResult:
    """
    Main entry point.  Given raw PDF bytes, return an ExtractionResult
    containing parsed questions and answers with any diagram crops.
    """
    settings = get_settings()
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    result = ExtractionResult()

    # Rasterise
    with tempfile.TemporaryDirectory() as tmpdir:
        pages: list[Image.Image] = convert_from_bytes(
            pdf_bytes, dpi=DPI, output_folder=tmpdir, fmt="png"
        )

    if not pages:
        raise ValueError("PDF produced no pages")

    pages = pages[:MAX_PAGES]
    total = len(pages)

    # Heuristic: last quarter of pages is likely mark scheme / answers
    q_pages   = pages[: max(1, int(total * 0.65))]
    ans_pages = pages[int(total * 0.65) :]

    # ── Extract questions (batch 2 pages at a time to fit context) ──────────
    paper_info_captured = False
    for i in range(0, len(q_pages), 2):
        batch = q_pages[i : i + 2]
        try:
            data = _call_claude(client, batch, EXTRACTION_PROMPT)
        except Exception:
            continue   # skip unreadable pages

        if not paper_info_captured and data.get("paper_info"):
            result.paper_info = data["paper_info"]
            paper_info_captured = True

        for q in data.get("questions", []):
            # Attach diagram crop if bbox provided
            if q.get("has_image") and q.get("image_bbox"):
                # Use first page of batch for crop (good enough heuristic)
                q["image_bytes"] = _crop_region(batch[0], q["image_bbox"])
            result.questions.append(q)

    # ── Extract answers ──────────────────────────────────────────────────────
    for i in range(0, len(ans_pages), 2):
        batch = ans_pages[i : i + 2]
        try:
            data = _call_claude(client, batch, ANSWER_PROMPT)
        except Exception:
            continue

        for a in data.get("answers", []):
            if a.get("has_image") and a.get("image_bbox"):
                a["image_bytes"] = _crop_region(batch[0], a["image_bbox"])
            result.answers.append(a)

    return result
