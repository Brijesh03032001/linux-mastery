import os
import tempfile

# Configure before the app is imported: a throwaway SQLite file and a test secret.
_tmp = tempfile.mkdtemp(prefix="lml-test-")
os.environ["LML_DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["LML_SECRET_KEY"] = "test-secret-key-that-is-long-enough-for-hs256"
os.environ["LML_ENV"] = "test"
os.environ["LML_AUTH_RATE_LIMIT_PER_MINUTE"] = "1000"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import mailer  # noqa: E402
from app.ratelimit import HITS  # noqa: E402
from app.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    mailer.outbox.clear()
    HITS.clear()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def signed_in(client):
    """Sign in with the magic-link flow and return auth headers."""

    def _login(email: str = "learner@example.com") -> dict[str, str]:
        assert client.post("/auth/magic-link", json={"email": email}).status_code == 202
        link = mailer.outbox[-1]["link"]
        token = link.split("token=", 1)[1]
        r = client.post("/auth/verify", json={"token": token})
        assert r.status_code == 200
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    return _login
