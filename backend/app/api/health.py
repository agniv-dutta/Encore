"""Liveness probe used by the platform and the Docker healthcheck."""
from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, str]:
    """Report that the process is up and able to serve requests."""
    return {"status": "ok"}
