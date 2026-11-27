import os
import pytest

# Enforce isolated test database for all automated testing
# Tests exercise the pipeline with simulated reference artifacts (64 KB dummy images).
os.environ["FORENSIX_DEMO_MODE"] = "1"
os.environ["DATABASE_URL"] = "sqlite:///./data/test_forensix.db"

from backend.app.core.database import Base, engine, init_db


@pytest.fixture(scope="session", autouse=True)
def setup_test_environment():
    init_db()
    yield

