"""The FastAPI app."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import literal, select

from accountable import config, db


def create_app() -> FastAPI:
    engine = db.open_engine(config.database_url())

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        with engine.connect() as connection:
            connection.execute(select(literal(1)))
        return {"status": "ok"}

    return app
