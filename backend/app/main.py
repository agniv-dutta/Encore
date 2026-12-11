"""FastAPI application factory."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

import app.models  # noqa: F401  (register models on Base.metadata)
from app.api.auth import router as auth_router
from app.api.bookings import router as bookings_router
from app.api.events import router as events_router
from app.api.health import router as health_router
from app.core.errors import ServiceError


def create_app() -> FastAPI:
    app = FastAPI(title="Encore Tickets API", version="0.1.0")
    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(bookings_router)
    app.include_router(events_router)

    @app.exception_handler(ServiceError)
    async def _service_error_handler(_request: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

    @app.exception_handler(RequestValidationError)
    async def _request_validation_error_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        details = [
            f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}"
            for error in exc.errors()
        ]
        detail = "; ".join(details) or "Request validation failed"
        return JSONResponse(status_code=422, content={"detail": detail})

    return app


app = create_app()
