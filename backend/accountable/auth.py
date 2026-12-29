"""Checks the Supabase sign-in token on every API request (A5)."""

from collections.abc import Awaitable, Callable

import jwt
from fastapi import Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from accountable import people

OPEN_PATHS = {("GET", "/api/health")}
# Supabase asks that public keys are not kept for longer than this
KEYS_LAST_SECONDS = 600


class KeysUnavailable(Exception):
    """There are no keys to check a token with, which says nothing about the token."""


class PublicKeys(jwt.PyJWKClient):
    def get_signing_keys(self, refresh: bool = False) -> list[jwt.PyJWK]:
        try:
            return super().get_signing_keys(refresh)
        # ValueError and OSError: a reply that isn't JSON, or one cut off part way
        except (jwt.PyJWTError, ValueError, OSError) as error:
            raise KeysUnavailable from error


class Checker:
    """Checks tokens against a Supabase project's published public keys."""

    def __init__(self, supabase_url: str) -> None:
        self.issuer = f"{supabase_url}/auth/v1"
        self.keys = PublicKeys(
            f"{self.issuer}/.well-known/jwks.json", lifespan=KEYS_LAST_SECONDS, timeout=5
        )

    def claims(self, token: str) -> dict:
        key = self.keys.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            key,
            algorithms=["ES256", "RS256"],
            issuer=self.issuer,
            audience="authenticated",
            options={"require": ["exp", "iss", "aud", "sub"]},
        )


def _refusal(status: int, detail: str) -> JSONResponse:
    headers = {"WWW-Authenticate": "Bearer"} if status == 401 else None
    return JSONResponse({"detail": detail}, status_code=status, headers=headers)


def _sign_in(request: Request) -> Response | None:
    """Puts the person on the request, or says why not."""
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        return _refusal(401, "Sign in to continue")
    try:
        claims = request.app.state.checker.claims(token)
    except KeysUnavailable:
        # Not a 401, which would sign the person out
        return _refusal(503, "Sign-in can't be checked right now. Try again.")
    except jwt.PyJWTError:
        return _refusal(401, "Sign in to continue")

    # Not user_metadata, which people can change for themselves
    metadata = claims.get("app_metadata") or {}
    name = str(metadata.get("full_name") or "").strip() or None
    email = claims.get("email") or None
    people.remember(request.app.state.engine, claims["sub"], name, email)
    request.state.person_id = claims["sub"]
    request.state.person = {"name": name or email or "Unknown", "email": email or ""}
    return None


async def require_sign_in(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Covers every address under /api, including ones that don't exist."""
    path = request.scope["path"]
    under_api = path == "/api" or path.startswith("/api/")
    if under_api and (request.method, path) not in OPEN_PATHS:
        refused = await run_in_threadpool(_sign_in, request)
        if refused:
            return refused
    return await call_next(request)


def person_id(request: Request) -> str:
    """The signed-in person, taken from the token and nothing else."""
    return request.state.person_id
