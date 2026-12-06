import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite:///./estora_test.db"

from app.core.db import get_db
from app.core.models_registry import Base
from app.core.seed import seed_database
from app.main import app


TEST_DB_URL = "sqlite:///./estora_test.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False}, future=True)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    if os.path.exists("estora_test.db"):
        os.remove("estora_test.db")
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield
    from app.core.db import engine as app_engine

    test_engine.dispose()
    app_engine.dispose()
    if os.path.exists("estora_test.db"):
        try:
            os.remove("estora_test.db")
        except PermissionError:
            pass


@pytest.fixture()
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client(db_session):
    def _override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
