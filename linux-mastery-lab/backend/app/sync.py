"""Snapshot <-> rows. Merge is record-level, last write wins on the record's timestamp."""

import json

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from . import models as m
from .schemas import UserData


def load_snapshot(db: Session, user_id: int) -> UserData:
    q = lambda model: db.scalars(select(model).where(model.user_id == user_id)).all()  # noqa: E731
    return UserData.model_validate(
        {
            "version": 1,
            "lessons": {
                r.lesson_id: {
                    "progress": r.progress,
                    "openedAt": r.opened_at,
                    "completedAt": r.completed_at,
                    "lastSection": r.last_section,
                    "updatedAt": r.updated_at,
                }
                for r in q(m.LessonProgress)
            },
            "bookmarks": {
                r.id: {"id": r.id, "kind": r.kind, "title": r.title, "url": r.url, "createdAt": r.created_at}
                for r in q(m.Bookmark)
            },
            "highlights": {
                r.id: {
                    "id": r.id, "type": r.type, "page": r.page, "pageTitle": r.page_title, "quote": r.quote,
                    "prefix": r.prefix, "suffix": r.suffix, "start": r.start, "end": r.end, "color": r.color,
                    "note": r.note, "heading": r.heading, "createdAt": r.created_at, "updatedAt": r.updated_at,
                }
                for r in q(m.Note)
            },
            "labs": {
                r.lab_id: {
                    "startedAt": r.started_at, "completedAt": r.completed_at, "hintsUsed": r.hints_used,
                    "commands": r.commands, "solutionViewed": r.solution_viewed, "updatedAt": r.updated_at,
                }
                for r in q(m.LabRun)
            },
            "simulators": {
                r.simulator_id: {"firstAt": r.first_at, "lastAt": r.last_at, "interactions": r.interactions}
                for r in q(m.SimulatorVisit)
            },
            "cards": {
                r.card_id: {"ease": r.ease, "interval": r.interval, "reps": r.reps, "lapses": r.lapses, "due": r.due, "last": r.last, "reviews": r.reviews}
                for r in q(m.FlashcardState)
            },
            "quizzes": [
                {"id": r.id, "quizId": r.quiz_id, "score": r.score, "total": r.total, "at": r.at}
                for r in sorted(q(m.QuizAttempt), key=lambda r: r.at)
            ],
            "mocks": [
                {
                    "id": r.id, "mockId": r.mock_id, "at": r.at, "durationMs": r.duration_ms,
                    "scores": json.loads(r.scores_json), "ticked": json.loads(r.ticked_json),
                }
                for r in sorted(q(m.MockAttempt), key=lambda r: r.at)
            ],
            "activity": {r.day: r.count for r in q(m.Streak)},
            "achievements": {r.achievement_id: r.unlocked_at for r in q(m.Achievement)},
        }
    )


def merge_snapshot(db: Session, user_id: int, incoming: UserData) -> UserData:
    current = load_snapshot(db, user_id)

    def newer(a, b, key: str) -> bool:  # noqa: ANN001
        return b is None or getattr(a, key) >= getattr(b, key)

    lessons = {**current.lessons}
    for k, v in incoming.lessons.items():
        if newer(v, lessons.get(k), "updated_at"):
            lessons[k] = v
    bookmarks = {**current.bookmarks}
    for k, v in incoming.bookmarks.items():
        if newer(v, bookmarks.get(k), "created_at"):
            bookmarks[k] = v
    highlights = {**current.highlights}
    for k, v in incoming.highlights.items():
        if newer(v, highlights.get(k), "updated_at"):
            highlights[k] = v
    labs = {**current.labs}
    for k, v in incoming.labs.items():
        if newer(v, labs.get(k), "updated_at"):
            labs[k] = v
    sims = {**current.simulators}
    for k, v in incoming.simulators.items():
        if newer(v, sims.get(k), "last_at"):
            sims[k] = v
    cards = {**current.cards}
    for k, v in incoming.cards.items():
        if newer(v, cards.get(k), "last"):
            cards[k] = v
    quizzes = {q.id: q for q in [*current.quizzes, *incoming.quizzes]}
    mocks = {x.id: x for x in [*current.mocks, *incoming.mocks]}
    activity = {**current.activity}
    for d, n in incoming.activity.items():
        activity[d] = max(activity.get(d, 0), n)
    achievements = {**current.achievements}
    for a, t in incoming.achievements.items():
        achievements[a] = min(achievements.get(a, t), t)

    # Replace the user's rows with the merged state in one transaction.
    for model in (m.LessonProgress, m.Bookmark, m.Note, m.LabRun, m.SimulatorVisit, m.FlashcardState,
                  m.QuizAttempt, m.MockAttempt, m.Streak, m.Achievement):
        db.execute(delete(model).where(model.user_id == user_id))
    u = user_id
    db.add_all(
        [m.LessonProgress(user_id=u, lesson_id=k, progress=v.progress, opened_at=v.opened_at, completed_at=v.completed_at,
                          last_section=v.last_section, updated_at=v.updated_at) for k, v in lessons.items()]
        + [m.Bookmark(user_id=u, id=k, kind=v.kind, title=v.title, url=v.url, created_at=v.created_at) for k, v in bookmarks.items()]
        + [m.Note(user_id=u, id=k, type=v.type, page=v.page, page_title=v.page_title, quote=v.quote, prefix=v.prefix,
                  suffix=v.suffix, start=v.start, end=v.end, color=v.color, note=v.note, heading=v.heading,
                  created_at=v.created_at, updated_at=v.updated_at) for k, v in highlights.items()]
        + [m.LabRun(user_id=u, lab_id=k, started_at=v.started_at, completed_at=v.completed_at, hints_used=v.hints_used,
                    commands=v.commands, solution_viewed=v.solution_viewed, updated_at=v.updated_at) for k, v in labs.items()]
        + [m.SimulatorVisit(user_id=u, simulator_id=k, first_at=v.first_at, last_at=v.last_at, interactions=v.interactions)
           for k, v in sims.items()]
        + [m.FlashcardState(user_id=u, card_id=k, ease=v.ease, interval=v.interval, reps=v.reps, lapses=v.lapses, due=v.due,
                            last=v.last, reviews=v.reviews) for k, v in cards.items()]
        + [m.QuizAttempt(user_id=u, id=q.id, quiz_id=q.quiz_id, score=q.score, total=q.total, at=q.at) for q in quizzes.values()]
        + [m.MockAttempt(user_id=u, id=x.id, mock_id=x.mock_id, at=x.at, duration_ms=x.duration_ms,
                         scores_json=json.dumps(x.scores), ticked_json=json.dumps(x.ticked)) for x in mocks.values()]
        + [m.Streak(user_id=u, day=d, count=n) for d, n in activity.items()]
        + [m.Achievement(user_id=u, achievement_id=a, unlocked_at=t) for a, t in achievements.items()]
    )
    db.commit()
    return load_snapshot(db, user_id)
