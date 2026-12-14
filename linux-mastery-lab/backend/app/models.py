"""Tables. Times are epoch milliseconds (BigInteger) to round-trip the browser's values exactly."""

from sqlalchemy import BigInteger, Boolean, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base

def user_fk() -> ForeignKey:
    return ForeignKey("users.id", ondelete="CASCADE")


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    created_at: Mapped[int] = mapped_column(BigInteger)


class LoginToken(Base):
    """One-time magic-link token. Only a SHA-256 hash is stored."""

    __tablename__ = "login_tokens"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(320), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[int] = mapped_column(BigInteger)
    used: Mapped[bool] = mapped_column(Boolean, default=False)


class LessonProgress(Base):
    __tablename__ = "lesson_progress"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    lesson_id: Mapped[str] = mapped_column(String(200), primary_key=True)
    progress: Mapped[float] = mapped_column(Float)
    opened_at: Mapped[int] = mapped_column(BigInteger)
    completed_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    last_section: Mapped[str | None] = mapped_column(String(200), nullable=True)
    updated_at: Mapped[int] = mapped_column(BigInteger)


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    quiz_id: Mapped[str] = mapped_column(String(200))
    score: Mapped[int] = mapped_column(Integer)
    total: Mapped[int] = mapped_column(Integer)
    at: Mapped[int] = mapped_column(BigInteger)


class FlashcardState(Base):
    __tablename__ = "flashcard_state"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    card_id: Mapped[str] = mapped_column(String(100), primary_key=True)
    ease: Mapped[float] = mapped_column(Float)
    interval: Mapped[float] = mapped_column(Float)
    reps: Mapped[int] = mapped_column(Integer)
    lapses: Mapped[int] = mapped_column(Integer)
    due: Mapped[int] = mapped_column(BigInteger)
    last: Mapped[int] = mapped_column(BigInteger)
    reviews: Mapped[int] = mapped_column(Integer, default=0)


class LabRun(Base):
    __tablename__ = "lab_runs"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    lab_id: Mapped[str] = mapped_column(String(100), primary_key=True)
    started_at: Mapped[int] = mapped_column(BigInteger)
    completed_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    hints_used: Mapped[int] = mapped_column(Integer)
    commands: Mapped[int] = mapped_column(Integer)
    solution_viewed: Mapped[bool] = mapped_column(Boolean)
    updated_at: Mapped[int] = mapped_column(BigInteger)


class Note(Base):
    """Highlights and page notes."""

    __tablename__ = "notes"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    type: Mapped[str] = mapped_column(String(8))
    page: Mapped[str] = mapped_column(String(400))
    page_title: Mapped[str] = mapped_column(String(400))
    quote: Mapped[str] = mapped_column(Text)
    prefix: Mapped[str] = mapped_column(Text)
    suffix: Mapped[str] = mapped_column(Text)
    start: Mapped[int] = mapped_column(Integer)
    end: Mapped[int] = mapped_column(Integer)
    color: Mapped[str] = mapped_column(String(16))
    note: Mapped[str] = mapped_column(Text)
    heading: Mapped[str] = mapped_column(Text)
    created_at: Mapped[int] = mapped_column(BigInteger)
    updated_at: Mapped[int] = mapped_column(BigInteger)


class Bookmark(Base):
    __tablename__ = "bookmarks"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    id: Mapped[str] = mapped_column(String(300), primary_key=True)
    kind: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(400))
    url: Mapped[str] = mapped_column(String(400))
    created_at: Mapped[int] = mapped_column(BigInteger)


class Streak(Base):
    """Activity count per local day; streaks are computed from these rows."""

    __tablename__ = "streaks"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    day: Mapped[str] = mapped_column(String(10), primary_key=True)
    count: Mapped[int] = mapped_column(Integer)


# Extra tables so a sync round trip is lossless (not in the minimum list, documented in the README).
class MockAttempt(Base):
    __tablename__ = "mock_attempts"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    mock_id: Mapped[str] = mapped_column(String(100))
    at: Mapped[int] = mapped_column(BigInteger)
    duration_ms: Mapped[int] = mapped_column(BigInteger)
    scores_json: Mapped[str] = mapped_column(Text)
    ticked_json: Mapped[str] = mapped_column(Text)


class SimulatorVisit(Base):
    __tablename__ = "simulator_visits"
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    simulator_id: Mapped[str] = mapped_column(String(100), primary_key=True)
    first_at: Mapped[int] = mapped_column(BigInteger)
    last_at: Mapped[int] = mapped_column(BigInteger)
    interactions: Mapped[int] = mapped_column(Integer)


class Achievement(Base):
    __tablename__ = "achievements"
    __table_args__ = (UniqueConstraint("user_id", "achievement_id"),)
    user_id: Mapped[int] = mapped_column(user_fk(), primary_key=True)
    achievement_id: Mapped[str] = mapped_column(String(100), primary_key=True)
    unlocked_at: Mapped[int] = mapped_column(BigInteger)
