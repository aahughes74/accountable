"""A stand-in for Supabase Auth, with made-up people and passwords and its own signing key.

The backend tests take tokens and public keys straight from here. The end-to-end tests and
`npm run dev:test` run it as a server: `python auth_stand_in.py <port>`.
"""

import json
import sys
import time

import jwt
import uvicorn
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from jwt.algorithms import ECAlgorithm

# Where the backend tests say Supabase is. Nothing listens there
URL = "http://supabase.test"
KEY = ec.generate_private_key(ec.SECP256R1())
KEY_ID = "stand-in"
LASTS = 3600

SAM = "sam@example.com"
ALEX = "alex@example.com"
# Alex has no full name, so is shown by email
PEOPLE = {
    SAM: {"id": "11111111-1111-1111-1111-111111111111", "full_name": "Sam Jones"},
    ALEX: {"id": "22222222-2222-2222-2222-222222222222", "full_name": None},
}
PASSWORD = "made-up-for-tests"


def jwks() -> dict:
    public = json.loads(ECAlgorithm.to_jwk(KEY.public_key()))
    return {"keys": [public | {"kid": KEY_ID, "alg": "ES256", "use": "sig"}]}


def _metadata(email: str) -> dict:
    name = PEOPLE[email]["full_name"]
    return {"full_name": name} if name else {}


def token(email: str = SAM, url: str = URL, key=KEY, **changes: object) -> str:
    """An access token. A claim given as None is left out."""
    now = int(time.time())
    claims = {
        "sub": PEOPLE[email]["id"],
        "email": email,
        "user_metadata": _metadata(email),
        "aud": "authenticated",
        "iss": f"{url}/auth/v1",
        "iat": now,
        "exp": now + LASTS,
    } | changes
    claims = {name: value for name, value in claims.items() if value is not None}
    return jwt.encode(claims, key, algorithm="ES256", headers={"kid": KEY_ID})


def session(email: str, url: str) -> dict:
    """What Supabase answers on signing in, and what its client keeps in the browser."""
    return {
        "access_token": token(email, url),
        "token_type": "bearer",
        "expires_in": LASTS,
        "expires_at": int(time.time()) + LASTS,
        "refresh_token": f"refresh:{email}",
        "user": {
            "id": PEOPLE[email]["id"],
            "email": email,
            "aud": "authenticated",
            "user_metadata": _metadata(email),
            "app_metadata": {},
            "created_at": "2026-01-01T00:00:00Z",
        },
    }


def _refused(code: str, message: str) -> JSONResponse:
    return JSONResponse({"code": 400, "error_code": code, "msg": message}, status_code=400)


def create_app(url: str) -> FastAPI:
    app = FastAPI()
    app.add_middleware(
        CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
    )

    @app.get("/auth/v1/.well-known/jwks.json")
    def keys() -> dict:
        return jwks()

    @app.post("/auth/v1/token")
    async def sign_in(request: Request, grant_type: str) -> Response:
        body = await request.json()
        if grant_type == "password":
            email = body.get("email")
            if email not in PEOPLE or body.get("password") != PASSWORD:
                return _refused("invalid_credentials", "Invalid login credentials")
        else:
            email = str(body.get("refresh_token")).removeprefix("refresh:")
            if email not in PEOPLE:
                return _refused("refresh_token_not_found", "Invalid Refresh Token")
        return JSONResponse(session(email, url))

    @app.post("/auth/v1/logout", status_code=204)
    def sign_out() -> None:
        return None

    return app


if __name__ == "__main__":
    port = int(sys.argv[1])
    uvicorn.run(
        create_app(f"http://127.0.0.1:{port}"), host="127.0.0.1", port=port, log_level="warning"
    )
