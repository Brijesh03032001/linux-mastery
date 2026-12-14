"""Pydantic v2 models mirroring the browser's UserData (src/store/types.ts), camelCase on the wire."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field
from pydantic.alias_generators import to_camel


class Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="ignore")


class LessonProgressIn(Camel):
    progress: float = Field(ge=0, le=1)
    opened_at: int
    completed_at: int | None = None
    last_section: str | None = Field(default=None, max_length=200)
    updated_at: int


class BookmarkIn(Camel):
    id: str = Field(max_length=300)
    kind: Literal["lesson", "guide", "simulator", "lab"]
    title: str = Field(max_length=400)
    url: str = Field(max_length=400)
    created_at: int


class HighlightIn(Camel):
    id: str = Field(max_length=100)
    type: Literal["hl", "page"]
    page: str = Field(max_length=400)
    page_title: str = Field(max_length=400)
    quote: str = Field(max_length=10_000)
    prefix: str = Field(max_length=500)
    suffix: str = Field(max_length=500)
    start: int
    end: int
    color: Literal["amber", "mint", "violet", "coral"]
    note: str = Field(max_length=20_000)
    heading: str = Field(max_length=400)
    created_at: int
    updated_at: int


class LabRunIn(Camel):
    started_at: int
    completed_at: int | None = None
    hints_used: int = Field(ge=0, le=3)
    commands: int = Field(ge=0)
    solution_viewed: bool
    updated_at: int


class SimulatorVisitIn(Camel):
    first_at: int
    last_at: int
    interactions: int = Field(ge=0)


class CardStateIn(Camel):
    ease: float
    interval: float
    reps: int
    lapses: int
    due: int
    last: int
    reviews: int = 0


class QuizAttemptIn(Camel):
    id: str = Field(max_length=100)
    quiz_id: str = Field(max_length=200)
    score: int
    total: int
    at: int


class MockAttemptIn(Camel):
    id: str = Field(max_length=100)
    mock_id: str = Field(max_length=100)
    at: int
    duration_ms: int
    scores: dict[str, int] = {}
    ticked: dict[str, list[int]] = {}


class UserData(Camel):
    version: Literal[1] = 1
    lessons: dict[str, LessonProgressIn] = {}
    bookmarks: dict[str, BookmarkIn] = {}
    highlights: dict[str, HighlightIn] = {}
    labs: dict[str, LabRunIn] = {}
    simulators: dict[str, SimulatorVisitIn] = {}
    cards: dict[str, CardStateIn] = {}
    quizzes: list[QuizAttemptIn] = []
    mocks: list[MockAttemptIn] = []
    activity: dict[str, int] = {}
    achievements: dict[str, int] = {}


class MagicLinkRequest(BaseModel):
    email: EmailStr


class VerifyRequest(BaseModel):
    token: str = Field(min_length=20, max_length=200)


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
