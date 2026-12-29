"""The FastAPI app."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import literal, select
from starlette.exceptions import HTTPException
from starlette.responses import Response
from starlette.types import Scope

from accountable import auth, config, db, errors, seed
from accountable.crm import routes


class Frontend(StaticFiles):
    """The built frontend. Any address that isn't a file gets the app, which shows the page."""

    async def get_response(self, path: str, scope: Scope) -> Response:
        if scope["path"] == "/api" or scope["path"].startswith("/api/"):
            raise HTTPException(404)
        try:
            return await super().get_response(path, scope)
        except HTTPException as error:
            if error.status_code != 404:
                raise
            return await super().get_response("index.html", scope)


def _create(database_url: str, **options: Any) -> FastAPI:
    checker = auth.Checker(config.supabase_url())
    engine = db.open_engine(database_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
        db.migrate(engine)
        seed.add_if_new(engine)
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan, **options)
    app.state.engine = engine
    app.state.checker = checker
    app.middleware("http")(auth.require_sign_in)
    # A website that points its own name at this computer is refused. Added last, so it runs first
    public = config.public_host()
    hosts = ["127.0.0.1", "localhost", *([public] if public else [])]
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts)
    errors.add_handlers(app)
    app.include_router(routes.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        with engine.connect() as connection:
            connection.execute(select(literal(1)))
        return {"status": "ok"}

    @app.get("/api/me")
    def me(request: Request) -> dict[str, str]:
        return request.state.person

    return app


def create_app() -> FastAPI:
    """The API for development, on the local database."""
    return _create(config.database_url())


def create_built_app() -> FastAPI:
    """The built app: the API and the built frontend, on DATABASE_URL."""
    # These pages would be open to anyone, and describe the whole API
    app = _create(config.built_database_url(), docs_url=None, redoc_url=None, openapi_url=None)
    app.mount("/", Frontend(directory=config.frontend_folder(), html=True))
    return app
