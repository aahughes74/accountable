"""Errors the API reports: 422 with a message per field, and 404."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class InvalidInput(Exception):
    def __init__(self, errors: dict[str, str]) -> None:
        super().__init__(errors)
        self.errors = errors


class NotFound(Exception):
    def __init__(self, what: str) -> None:
        super().__init__(f"{what} not found")


def _message(error: dict) -> str:
    if error["type"] in ("missing", "string_too_short") or error.get("input") is None:
        return "This is required"
    return error["msg"].removeprefix("Value error, ")


def add_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    def invalid_request(request: Request, error: RequestValidationError) -> JSONResponse:
        errors = {}
        for item in error.errors():
            place = item["loc"][-1]
            errors[place if isinstance(place, str) else "body"] = _message(item)
        return JSONResponse({"errors": errors}, status_code=422)

    @app.exception_handler(InvalidInput)
    def invalid_input(request: Request, error: InvalidInput) -> JSONResponse:
        return JSONResponse({"errors": error.errors}, status_code=422)

    @app.exception_handler(NotFound)
    def not_found(request: Request, error: NotFound) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=404)
