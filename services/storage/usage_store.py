from typing import Dict, Any
from datetime import datetime, timezone
from services.storage.json_store import JsonStore

class UsageStore:
    def __init__(self):
        # Stores usage data in data/cogs_data/user_usage.json
        self.db = JsonStore("user_usage.json")

    def _get_today_str(self) -> str:
        """Returns current date as YYYY-MM-DD string (UTC)."""
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")

    def get_usage(self, user_id: str, feature: str) -> int:
        """
        Get current usage count for a user on a specific feature for today.
        Resets if the stored date is different from today.
        """
        today = self._get_today_str()
        user_data = self.db.get(user_id, {})
        
        # If no data or old date, usage is 0
        if user_data.get("date") != today:
            return 0
        
        return user_data.get(feature, 0)

    def increment_usage(self, user_id: str, feature: str):
        """
        Increments usage for a feature. Resets counts if it's a new day.
        """
        today = self._get_today_str()
        user_data = self.db.get(user_id, {})

        # Check for day rollover
        if user_data.get("date") != today:
            user_data = {
                "date": today,
                "chat": 0,
                "art": 0
            }

        # Increment specific feature
        current_val = user_data.get(feature, 0)
        user_data[feature] = current_val + 1
        
        # Save back
        self.db.set(user_id, user_data)
