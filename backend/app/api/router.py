"""
API Router with Auto-Discovery
All routers in v1/ are automatically registered.
"""
import importlib
import pkgutil
from pathlib import Path
from fastapi import APIRouter


def auto_discover_routers(package_path: str) -> APIRouter:
    """Automatically discover and include all routers from a package."""
    main_router = APIRouter()
    package = importlib.import_module(package_path)
    package_dir = Path(package.__file__).parent
    
    for _, module_name, _ in pkgutil.iter_modules([str(package_dir)]):
        if module_name.startswith("_"):
            continue

        try:
            module = importlib.import_module(f"{package_path}.{module_name}")
        except ImportError as e:
            import warnings
            warnings.warn(f"Skipping module '{module_name}': {e}")
            continue

        if hasattr(module, "router"):
            prefix = f"/{module_name.replace('_', '-')}"
            tags = [module_name.replace("_", " ").title()]
            main_router.include_router(module.router, prefix=prefix, tags=tags)
    
    return main_router


# Create main API router with auto-discovered routes
api_router = auto_discover_routers("app.api.v1")
