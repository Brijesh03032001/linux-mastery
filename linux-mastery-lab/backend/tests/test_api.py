import json

from app import mailer
from app.config import get_settings

SNAPSHOT = {
    "version": 1,
    "lessons": {"memory-and-cpu/virtual-memory-and-swap": {"progress": 0.5, "openedAt": 1, "updatedAt": 10}},
    "bookmarks": {"lesson:x": {"id": "lesson:x", "kind": "lesson", "title": "X", "url": "/learn/a/b", "createdAt": 5}},
    "highlights": {
        "h1": {
            "id": "h1", "type": "hl", "page": "/learn/a/b", "pageTitle": "A", "quote": "page fault", "prefix": "a ",
            "suffix": " is", "start": 10, "end": 20, "color": "amber", "note": "remember", "heading": "5", "createdAt": 1,
            "updatedAt": 2,
        }
    },
    "labs": {"perm-fo-sh": {"startedAt": 1, "hintsUsed": 1, "commands": 4, "solutionViewed": False, "updatedAt": 3}},
    "simulators": {"page-replacement": {"firstAt": 1, "lastAt": 2, "interactions": 3}},
    "cards": {"st-1": {"ease": 2.5, "interval": 1, "reps": 1, "lapses": 0, "due": 100, "last": 50}},
    "quizzes": [{"id": "q1", "quizId": "Memory and CPU", "score": 7, "total": 10, "at": 9}],
    "mocks": [{"id": "m1", "mockId": "full-run", "at": 9, "durationMs": 1000, "scores": {"3": 2}, "ticked": {"3": [0, 1]}}],
    "activity": {"2026-12-01": 3},
    "achievements": {"first-lesson": 77},
}


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_sync_requires_auth(client):
    assert client.get("/sync").status_code == 401
    assert client.get("/sync", headers={"Authorization": "Bearer nonsense"}).status_code == 401


def test_magic_link_is_single_use_and_does_not_leak_accounts(client):
    r = client.post("/auth/magic-link", json={"email": "new@example.com"})
    assert r.status_code == 202
    token = mailer.outbox[-1]["link"].split("token=", 1)[1]
    assert client.post("/auth/verify", json={"token": token}).status_code == 200
    assert client.post("/auth/verify", json={"token": token}).status_code == 400
    assert client.post("/auth/verify", json={"token": "x" * 40}).status_code == 400
    assert client.post("/auth/magic-link", json={"email": "not-an-email"}).status_code == 422


def test_sync_round_trip_is_lossless(client, signed_in):
    h = signed_in()
    r = client.put("/sync", headers=h, content=json.dumps(SNAPSHOT))
    assert r.status_code == 200, r.text
    got = client.get("/sync", headers=h).json()
    assert got["lessons"]["memory-and-cpu/virtual-memory-and-swap"]["progress"] == 0.5
    assert got["highlights"]["h1"]["note"] == "remember"
    assert got["mocks"][0]["ticked"] == {"3": [0, 1]}
    assert got["activity"] == {"2026-12-01": 3}
    assert got["achievements"] == {"first-lesson": 77}


def test_sync_merge_last_write_wins(client, signed_in):
    h = signed_in()
    client.put("/sync", headers=h, content=json.dumps(SNAPSHOT))
    older = json.loads(json.dumps(SNAPSHOT))
    older["lessons"]["memory-and-cpu/virtual-memory-and-swap"] = {"progress": 0.1, "openedAt": 1, "updatedAt": 5}
    older["activity"] = {"2026-12-01": 1, "2026-12-02": 2}
    older["quizzes"] = [{"id": "q2", "quizId": "g", "score": 1, "total": 10, "at": 11}]
    got = client.put("/sync", headers=h, content=json.dumps(older)).json()
    assert got["lessons"]["memory-and-cpu/virtual-memory-and-swap"]["progress"] == 0.5  # newer kept
    assert got["activity"] == {"2026-12-01": 3, "2026-12-02": 2}
    assert [q["id"] for q in got["quizzes"]] == ["q1", "q2"]


def test_users_are_isolated(client, signed_in):
    a = signed_in("a@example.com")
    b = signed_in("b@example.com")
    client.put("/sync", headers=a, content=json.dumps(SNAPSHOT))
    assert client.get("/sync", headers=b).json()["lessons"] == {}


def test_account_deletion_removes_everything(client, signed_in):
    h = signed_in()
    client.put("/sync", headers=h, content=json.dumps(SNAPSHOT))
    assert client.delete("/account", headers=h).status_code == 204
    assert client.get("/sync", headers=h).status_code == 401
    h2 = signed_in()  # signing up again starts from nothing
    assert client.get("/sync", headers=h2).json()["highlights"] == {}


def test_rejects_invalid_and_oversized_snapshots(client, signed_in):
    h = signed_in()
    bad = json.loads(json.dumps(SNAPSHOT))
    bad["highlights"]["h1"]["color"] = "neon"
    assert client.put("/sync", headers=h, content=json.dumps(bad)).status_code == 422
    big = '{"version":1,"activity":{"x":"' + "a" * (get_settings().max_sync_bytes + 10) + '"}}'
    assert client.put("/sync", headers=h, content=big).status_code == 413


def test_rate_limit_on_auth(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "auth_rate_limit_per_minute", 3)
    codes = [client.post("/auth/magic-link", json={"email": f"r{i}@example.com"}).status_code for i in range(5)]
    assert codes[:3] == [202, 202, 202]
    assert 429 in codes[3:]
