import os
import subprocess
import sys
import tempfile
from pathlib import Path

import sqlalchemy as sa

ROOT = Path(__file__).resolve().parents[1]


def test_alembic_upgrade_creates_every_table():
    with tempfile.TemporaryDirectory() as d:
        url = f"sqlite:///{d}/m.db"
        env = {**os.environ, "LML_DATABASE_URL": url}
        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, env=env, check=True, capture_output=True)
        names = set(sa.inspect(sa.create_engine(url)).get_table_names())
        for t in ["users", "lesson_progress", "quiz_attempts", "flashcard_state", "lab_runs", "notes", "bookmarks", "streaks"]:
            assert t in names
