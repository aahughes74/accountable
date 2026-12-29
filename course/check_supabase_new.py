# /// script
# requires-python = ">=3.12"
# dependencies = ["httpx>=0.28", "psycopg[binary]>=3.2", "python-dotenv>=1.0"]
# ///
"""Check the settings in .env for a self-hosted Supabase (Docker), optionally reached through ngrok.

From the accountable folder:

    uv run course/check_supabase_new.py

It reads DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from .env, connects to the database
and asks Supabase Auth for its settings. It changes nothing, and it never prints your password or key.

How this differs from check_supabase.py, which is for Supabase's cloud:
- There is no project ref. The pooler user is postgres.<POOLER_TENANT_ID>.
- SUPABASE_URL is your own address: localhost:8000, or the https address ngrok gives you.
- The key can be an sb_publishable_ key or the older anon key.
- Settings are changed in the .env file next to Supabase's docker-compose.yml, not in a dashboard.
"""

import base64
import binascii
import ipaddress
import json
import re
import sys
from importlib import import_module
from pathlib import Path
from urllib.parse import urlsplit

# uv installs these three from the list at the top of this file, not into the project.
# A plain import fails the project's type check where the project doesn't have them,
# and a skip comment fails it where the project does, so this file loads them by name.
httpx = import_module("httpx")
psycopg = import_module("psycopg")
dotenv_values = import_module("dotenv").dotenv_values

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
NAMES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
EXAMPLE_PARTS = (
    "abcdefghijklmnopqrst",
    "your-database-password",
    "YOUR-PASSWORD",
    "your-key",
    "your-tenant-id",
    "your-super-secret",
)
URL_SAFE = re.compile(r"(?:[A-Za-z0-9\-._~]|%[0-9A-Fa-f]{2})+")
CLOUD_HOSTS = (".supabase.co", ".supabase.com")

problems: list[str] = []


def ok(message: str) -> None:
    print(f"  ok   {message}")


def note(message: str) -> None:
    print(f"  note {message}")


def fix(message: str) -> None:
    problems.append(message)
    print(f"  FIX  {message}")


def read_settings() -> dict[str, str]:
    """The three settings from .env that are filled in with real values."""
    values = dotenv_values(ENV_FILE)
    settings = {}
    for name in NAMES:
        value = (values.get(name) or "").strip()
        if not value:
            fix(f"{name} is missing from .env.")
        elif pasted := re.match(r"[A-Z_]+=", value):
            fix(f"{name} has {pasted.group()} pasted in front of its value. Keep only the value after it.")
        elif any(part in value for part in EXAMPLE_PARTS):
            fix(f"{name} still has part of an example in it. Use your own value.")
        else:
            settings[name] = value
    return settings


def is_local(host: str) -> bool:
    """Whether an address only works from this computer or its own network."""
    if host in ("localhost", "host.docker.internal"):
        return True
    try:
        return ipaddress.ip_address(host).is_private
    except ValueError:
        return False


def check_database_url(url: str) -> bool:
    """Check the connection string's shape. Returns whether it is worth connecting with."""
    example = "postgresql://postgres.<POOLER_TENANT_ID>:<POSTGRES_PASSWORD>@localhost:5432/postgres"
    scheme, _, rest = url.partition("://")
    user_info, _, address = rest.rpartition("@")
    user, _, password = user_info.partition(":")
    if scheme not in ("postgresql", "postgres") or not password:
        fix(f"DATABASE_URL should look like {example}")
        return False
    if not URL_SAFE.fullmatch(password):
        fix(
            "The password in DATABASE_URL has a character that can break the address, such as @ : / ? # or a space. "
            "Percent-encode it (@ is %40), or use a password with only letters and numbers."
        )
        return False
    host, _, port = address.partition("/")[0].rpartition(":")
    host = host.strip("[]")
    if not host or not port.isdigit():
        fix(f"DATABASE_URL needs a host and a port, like {example}")
        return False
    return check_database_address(user, host, port)


def check_database_address(user: str, host: str, port: str) -> bool:
    if host.endswith(CLOUD_HOSTS):
        fix("DATABASE_URL points at Supabase's cloud. Use your own pooler, or check_supabase.py for the cloud.")
        return False
    if port == "6543":
        fix("DATABASE_URL uses port 6543, the transaction pooler. Use the session pooler on port 5432.")
        return False
    if not user.startswith("postgres."):
        fix("The user in DATABASE_URL should be postgres, a dot and POOLER_TENANT_ID from Supabase's .env.")
        return False
    ok(f"DATABASE_URL is a pooler connection to {host}:{port}")
    if is_local(host):
        note(
            "The database address only works on this computer or network. ngrok's web address doesn't carry "
            "database traffic, so a deployed app (such as on Render) would need its own tunnel to port 5432."
        )
    return True


def check_project_url(url: str) -> bool:
    parts = urlsplit(url)
    host = parts.hostname or ""
    if parts.scheme not in ("http", "https") or not host or parts.username:
        fix("SUPABASE_URL should look like https://your-name.ngrok-free.dev or http://localhost:8000.")
        return False
    if host.endswith(CLOUD_HOSTS):
        fix("SUPABASE_URL points at Supabase's cloud. Use your own address, or check_supabase.py for the cloud.")
        return False
    if parts.path.strip("/") or parts.query:
        fix("SUPABASE_URL should end after the host and port, with no path such as /auth/v1 or /rest/v1.")
        return False
    if is_local(host):
        ok(f"SUPABASE_URL is local: {host}")
        note("A deployed app can't reach a local address. Use the ngrok https address for that.")
        return True
    if parts.scheme != "https":
        fix("SUPABASE_URL is a public address over http, which sends passwords unencrypted. Use https.")
        return False
    ok(f"SUPABASE_URL is public: {host}")
    return True


def jwt_role(key: str) -> str | None:
    """The role inside an older-style Supabase key, or None if it isn't one."""
    parts = key.split(".")
    if len(parts) != 3:
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)))
    except (binascii.Error, ValueError):
        return None
    return payload.get("role") if isinstance(payload, dict) else None


def check_key(key: str) -> bool:
    role = jwt_role(key)
    if key.startswith("sb_secret_") or role == "service_role":
        fix("SUPABASE_PUBLISHABLE_KEY is a secret key, which must never reach the browser. Use the publishable key.")
        return False
    if key.startswith("sb_publishable_"):
        ok("SUPABASE_PUBLISHABLE_KEY is a publishable key")
        return True
    if role == "anon":
        ok("SUPABASE_PUBLISHABLE_KEY is an anon key, the older kind of publishable key")
        return True
    fix("SUPABASE_PUBLISHABLE_KEY should be SUPABASE_PUBLISHABLE_KEY or ANON_KEY from Supabase's .env.")
    return False


def check_database(url: str) -> None:
    try:
        with psycopg.connect(url, connect_timeout=15) as connection:
            connection.execute("select 1")
            version = connection.info.parameter_status("server_version")
    except psycopg.OperationalError as error:
        fix(database_problem(str(error)))
        return
    ok(f"Connected to the database (Postgres {version})")


def database_problem(message: str) -> str:
    if "password authentication failed" in message:
        return "The database refused the password. Use POSTGRES_PASSWORD from Supabase's .env."
    if re.search(r"tenant.*not found", message, re.IGNORECASE):
        return "The pooler doesn't know that tenant. The part after postgres. must match POOLER_TENANT_ID."
    last_line = message.strip().splitlines()[-1]
    return f"Couldn't connect to the database. Is the supabase-pooler container healthy? {last_line}"


def check_auth(url: str, key: str) -> None:
    # The second header skips the warning page that free ngrok addresses can show
    headers = {"apikey": key, "ngrok-skip-browser-warning": "true"}
    try:
        response = httpx.get(f"{url.rstrip('/')}/auth/v1/settings", headers=headers, timeout=15)
    except httpx.HTTPError as error:
        fix(f"Couldn't reach Supabase at SUPABASE_URL. Are Docker and ngrok running? {error}")
        return
    if code := response.headers.get("ngrok-error-code"):
        fix(f"ngrok answered with {code}. Check that `ngrok http 8000` is running and SUPABASE_URL is its address.")
        return
    if response.status_code == 401:
        fix(
            "Supabase didn't accept the key. Copy it again from Supabase's .env. After changing keys there, "
            "recreate the containers."
        )
        return
    if response.status_code != 200:
        fix(f"Supabase Auth answered {response.status_code}. Is the supabase-auth container healthy?")
        return
    check_signups(response)


def check_signups(response) -> None:
    try:
        disabled = response.json()["disable_signup"]
    except (ValueError, KeyError, TypeError):
        fix("SUPABASE_URL answered, but not with Supabase Auth's settings. Check the address.")
        return
    ok("Supabase Auth accepted the key")
    if disabled:
        ok("Sign-ups are off")
    else:
        fix("Sign-ups are on. Set DISABLE_SIGNUP=true in Supabase's .env and recreate the auth container.")


def main() -> int:
    print(f"Checking {ENV_FILE}\n")
    if not ENV_FILE.exists():
        print("There's no .env file there yet. Create it with DATABASE_URL, SUPABASE_URL and the key.")
        return 1
    settings = read_settings()
    database_ok = "DATABASE_URL" in settings and check_database_url(settings["DATABASE_URL"])
    url_ok = "SUPABASE_URL" in settings and check_project_url(settings["SUPABASE_URL"])
    key_ok = "SUPABASE_PUBLISHABLE_KEY" in settings and check_key(settings["SUPABASE_PUBLISHABLE_KEY"])
    if database_ok:
        check_database(settings["DATABASE_URL"])
    if url_ok and key_ok:
        check_auth(settings["SUPABASE_URL"], settings["SUPABASE_PUBLISHABLE_KEY"])
    if problems:
        print(f"\n{len(problems)} to fix. Make the changes and run this again.")
        return 1
    print("\nAll good. Your settings are ready.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
