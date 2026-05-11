from pydantic import BaseModel, UUID4
from typing import Optional
from datetime import datetime


class SourceOut(BaseModel):
    id: UUID4
    file_name: str
    school: Optional[str]
    subject: Optional[str]
    paper: Optional[str]
    year: Optional[int]
    total_pages: Optional[int]
    status: str
    error_message: Optional[str]
    created_at: datetime


class AnswerOut(BaseModel):
    answer_text: Optional[str]
    answer_steps: list[str]
    answer_has_image: bool
    answer_image_url: Optional[str]


class QuestionOut(BaseModel):
    id: UUID4
    source_id: UUID4
    question_number: str
    marks: Optional[int]
    text: str
    has_image: bool
    image_url: Optional[str]       # signed URL resolved by backend
    difficulty: Optional[str]
    page_number: Optional[int]
    created_at: datetime
    school: Optional[str]
    subject: Optional[str]
    paper: Optional[str]
    year: Optional[int]
    source_name: str
    topics: list[str]
    answer: Optional[AnswerOut]


class QuestionListOut(BaseModel):
    items: list[QuestionOut]
    total: int


class ProcessStatusOut(BaseModel):
    source_id: str
    status: str
    message: str
