"""FastAPI application factory."""

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import app.models  # noqa: F401  (register models on Base.metadata)
from app.api.auth import router as auth_router
from app.api.bookings import router as bookings_router
from app.api.events import router as events_router
from app.api.health import router as health_router
from app.core.config import get_settings
from app.core.errors import ServiceError


def create_app() -> FastAPI:
    app = FastAPI(title="Encore Tickets API", version="0.1.0")

    origins = get_settings().cors_origin_list
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        # A wildcard must never be combined with credentials.
        allow_credentials="*" not in origins,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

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
        # FastAPI's array shape lets clients map detail[].loc onto form fields.
        return JSONResponse(
            status_code=422,
            content={"detail": jsonable_encoder(exc.errors())},
        )

    return app


app = create_app()
