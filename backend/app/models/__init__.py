"""
SQLAlchemy Models Package - Auto-exports all models
"""
import importlib
import pkgutil
from pathlib import Path

# Auto-export all models from this package
_package_path = Path(__file__).parent

for _, module_name, _ in pkgutil.iter_modules([str(_package_path)]):
    if module_name not in ("base", "__init__"):
        module = importlib.import_module(f".{module_name}", __package__)
        for attr_name in dir(module):
            attr = getattr(module, attr_name)
            if isinstance(attr, type) and hasattr(attr, "__tablename__"):
                globals()[attr_name] = attr
