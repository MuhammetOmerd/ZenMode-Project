"""
Custom Exception Classes
"""
from typing import Any, Optional


class ZenTeamException(Exception):
    """Base exception for ZenTeam application."""
    
    def __init__(
        self,
        message: str = "An error occurred",
        status_code: int = 500,
        details: Optional[Any] = None
    ):
        self.message = message
        self.status_code = status_code
        self.details = details
        super().__init__(self.message)
# minor commit

class AuthenticationError(ZenTeamException):
    """Authentication related errors."""
    
    def __init__(self, message: str = "Authentication failed"):
        super().__init__(message=message, status_code=401)


class AuthorizationError(ZenTeamException):
    """Authorization related errors."""
    
    def __init__(self, message: str = "Not authorized"):
        super().__init__(message=message, status_code=403)


class NotFoundError(ZenTeamException):
    """Resource not found errors."""
    
    def __init__(self, resource: str = "Resource"):
        super().__init__(message=f"{resource} not found", status_code=404)


class ValidationError(ZenTeamException):
    """Validation errors."""
    
    def __init__(self, message: str = "Validation error", details: Any = None):
        super().__init__(message=message, status_code=422, details=details)


class ConflictError(ZenTeamException):
    """Conflict errors (duplicate resource, etc.)."""
    
    def __init__(self, message: str = "Resource already exists"):
        super().__init__(message=message, status_code=409)


class RateLimitError(ZenTeamException):
    """Rate limit exceeded."""
    
    def __init__(self, message: str = "Rate limit exceeded"):
        super().__init__(message=message, status_code=429)


class ExternalServiceError(ZenTeamException):
    """External service (OpenAI, etc.) errors."""
    
    def __init__(self, service: str = "External service", message: str = ""):
        super().__init__(
            message=f"{service} error: {message}" if message else f"{service} unavailable",
            status_code=502
        )
