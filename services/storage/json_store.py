import json
import os
from pathlib import Path
from typing import Any, Dict

class JsonStore:
    def __init__(self, filename: str):
        self.project_root = Path(__file__).resolve().parents[2]
        self.data_dir = self.project_root / "data" / "cogs_data"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.file_path = self.data_dir / filename
        self._data: Dict[str, Any] = {}
        self.load()

    def load(self):
        if self.file_path.exists():
            try:
                self._data = json.loads(self.file_path.read_text(encoding="utf-8"))
            except Exception:
                self._data = {}
        else:
            self._data = {}

    def save(self):
        self.file_path.write_text(
            json.dumps(self._data, indent=2, ensure_ascii=False),
            encoding="utf-8"
        )

    def get(self, key: str, default: Any = None) -> Any:
        return self._data.get(str(key), default)

    def set(self, key: str, value: Any):
        self._data[str(key)] = value
        self.save()

    def delete(self, key: str):
        if str(key) in self._data:
            del self._data[str(key)]
            self.save()
            
    def all(self) -> Dict[str, Any]:
        return self._data
