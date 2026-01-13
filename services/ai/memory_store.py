import os
import json
from pathlib import Path
from collections import defaultdict

class MemoryStore:
    def __init__(self):
        self.project_root = Path(__file__).resolve().parents[2] # Go up two levels from services/ai
        self.data_dir = self.project_root / "data"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.memory_path = self.data_dir / "ai_memory.json"
        self.protocol_path = self.data_dir / "server_protocols.json"

        self.server_memories = {}
        self.all_memories = {}

        self.load_all_data()

    def load_all_data(self):
        if self.memory_path.exists():
            try:
                self.all_memories = json.loads(self.memory_path.read_text(encoding="utf-8"))
            except Exception:
                self.all_memories = {}

        if self.protocol_path.exists():
            try:
                self.server_memories = json.loads(self.protocol_path.read_text(encoding="utf-8"))
            except Exception:
                self.server_memories = {}

    def save_personal_memory(self, user_id: str, new_memory: str):
        user_list = self.all_memories.setdefault(user_id, [])
        if new_memory not in user_list:
            user_list.append(new_memory)
            self.memory_path.write_text(
                json.dumps(self.all_memories, indent=2, ensure_ascii=False),
                encoding="utf-8"
            )

    def save_server_protocol(self, guild_id: str, instruction: str):
        self.server_memories[guild_id] = instruction
        self.protocol_path.write_text(
            json.dumps(self.server_memories, indent=2, ensure_ascii=False),
            encoding="utf-8"
        )

    def get_personal_memories(self, user_id: str) -> list[str]:
        return self.all_memories.get(user_id, [])

    def get_server_protocol(self, guild_id: str) -> str:
        return self.server_memories.get(guild_id, "No special instructions.")

    def delete_personal_memory(self, user_id: str, index: int) -> bool:
        user_list = self.all_memories.get(user_id, [])
        if 0 <= index < len(user_list):
            user_list.pop(index)
            self.memory_path.write_text(
                json.dumps(self.all_memories, indent=2, ensure_ascii=False),
                encoding="utf-8"
            )
            return True
        return False
