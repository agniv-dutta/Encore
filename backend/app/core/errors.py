"""Domain-level errors that services raise; the API layer maps them to HTTP.

Keeping them out of the services means the business rules stay framework
agnostic and can be reused by scripts or background jobs.
"""


class ServiceError(Exception):
    status_code = 400
    detail = "Request could not be processed"

    def __init__(self, detail: str | None = None, status_code: int | None = None) -> None:
        self.detail = detail or self.detail
        self.status_code = status_code or self.status_code
        super().__init__(self.detail)


class NotFoundError(ServiceError):
    status_code = 404
    detail = "Resource not found"


class ConflictError(ServiceError):
    status_code = 409


class AuthenticationError(ServiceError):
    status_code = 401
    detail = "Not authenticated"


class ForbiddenError(ServiceError):
    status_code = 403
    detail = "You do not have permission to perform this action"


class DomainValidationError(ServiceError):
    status_code = 422
