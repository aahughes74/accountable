"""The FastAPI app."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy import literal, select

from accountable import config, db, errors, seed
from accountable.crm import routes


def create_app() -> FastAPI:
    engine = db.open_engine(config.database_url())

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        db.metadata.create_all(engine)
        seed.add_if_new(engine)
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.engine = engine
    # There is no sign-in, so a website that points its own name at this computer is refused
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
    errors.add_handlers(app)
    app.include_router(routes.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        with engine.connect() as connection:
            connection.execute(select(literal(1)))
        return {"status": "ok"}

    return app
