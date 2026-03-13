"""
Standardized API Response Schemas
"""
from typing import Any, Generic, List, Optional, TypeVar
from pydantic import BaseModel

T = TypeVar('T')


class ResponseBase(BaseModel):
    """Base response model."""
    success: bool = True
    message: Optional[str] = None


class DataResponse(ResponseBase, Generic[T]):
    """Single item response."""
    data: T


class ListResponse(ResponseBase, Generic[T]):
    """List response with optional pagination."""
    data: List[T]
    total: Optional[int] = None


class PaginatedResponse(ResponseBase, Generic[T]):
    """Paginated list response."""
    data: List[T]
    total: int
    page: int
    size: int
    pages: int


class ErrorResponse(BaseModel):
    """Error response model."""
    success: bool = False
    message: str
    error_code: Optional[str] = None
    details: Optional[Any] = None


def paginate(items: List[Any], total: int, page: int, size: int) -> dict:
    """
    Create pagination metadata.
    
    Args:
        items: List of items for current page
        total: Total number of items
        page: Current page number
        size: Items per page
    
    Returns:
        Pagination dictionary
    """
    pages = (total + size - 1) // size if size > 0 else 0
    return {
        "data": items,
        "total": total,
        "page": page,
        "size": size,
        "pages": pages,
    }
