import json
from pathlib import Path
from typing import Dict, Any, Tuple, Set

import discord
from discord.ext import commands

from services.storage.usage_store import UsageStore
from services.ai.engine import get_creator_id

_usage_store = UsageStore()

def load_config() -> Dict[str, Any]:
    root = Path(__file__).resolve().parents[2]
    config_path = root / "config" / "bot_config.json"
    if config_path.exists():
        return json.loads(config_path.read_text(encoding="utf-8"))
    return {}

def get_user_roles(member: discord.Member, config: Dict[str, Any]) -> Set[str]:
    """Returns a set of internal role names the member has based on IDs in config."""
    role_map = config.get("ROLES", {})
    member_role_ids = {r.id for r in member.roles}
    
    found_roles = set()
    for internal_name, role_id in role_map.items():
        if role_id in member_role_ids:
            found_roles.add(internal_name)
    return found_roles

async def get_user_capabilities(user: Any) -> Dict[str, Any]:
    """
    Analyzes user roles and returns their calculated limits and allowed features.
    """
    config = load_config()
    creator_id = get_creator_id()
    
    # Default (No roles/Unknown user)
    caps = {
        "is_creator": False,
        "limits": {"chat": 0, "art": 0, "high_edit": 0},
        "features": set(),
        "edit_levels": set() # e.g. {1,2,3}
    }

    if user.id == creator_id:
        caps["is_creator"] = True
        caps["limits"] = {"chat": 99999, "art": 99999, "high_edit": 99999}
        caps["features"] = {"detailed_prompts", "memory_control", "creator_features", "personality_flavor"}
        caps["edit_levels"] = set(range(1, 11))
        return caps

    if not isinstance(user, discord.Member):
        # In DMs we might not have member roles easily if not in a mutual guild monitored
        # For simplicity, we assume 'allowed' if they are chatting with the bot, 
        # but technically we should check mutual guilds.
        # Let's check the monitored guild from config.
        guild_id = config.get("GUILD_ID_TO_MONITOR")
        if guild_id:
            # This is tricky without a bot instance. 
            # If we don't have roles, they get 0 limits or base 'allowed' limits?
            # User mentioned 'allowed' is the free tier.
            pass

    roles = set()
    if isinstance(user, discord.Member):
        roles = get_user_roles(user, config)

    # If they have 'awake', they get everything
    if "awake" in roles:
        caps["limits"] = {"chat": 99999, "art": 99999, "high_edit": 99999}
        caps["features"] = {"detailed_prompts", "memory_control", "creator_features", "personality_flavor"}
        caps["edit_levels"] = set(range(1, 11))
        return caps

    # Start with base 'allowed' limits if they have that role
    if "allowed" in roles:
        base = config.get("BASE_LIMITS", {}).get("allowed", {})
        caps["limits"]["chat"] = base.get("chat", 20)
        caps["limits"]["art"] = base.get("art", 3)
        caps["limits"]["high_edit"] = base.get("high_edit", 1)
        caps["edit_levels"].update({1, 2, 3}) # Standard low levels
        # Allowed gets one free high-level edit (7-10) - we handle this via limits["high_edit"]
    
    # Bonuses / Stacking
    bonuses = config.get("BONUSES", {})
    
    if "glitch" in roles:
        b = bonuses.get("glitch", {})
        caps["limits"]["art"] += b.get("art", 0)
        caps["limits"]["chat"] += b.get("chat", 0)
        caps["edit_levels"].update({4, 5, 6})
    
    if "renderer" in roles:
        b = bonuses.get("renderer", {})
        caps["limits"]["art"] += b.get("art", 0)
        caps["edit_levels"].update({4, 5, 6})

    if "overdrive" in roles:
        b = bonuses.get("overdrive", {})
        caps["limits"]["art"] += b.get("art", 0)
        caps["limits"]["high_edit"] += b.get("high_edit", 0)
        # Overdrive unlocks 7-10
        caps["edit_levels"].update({7, 8, 9, 10})

    # Feature Packs
    if "prompter" in roles:
        caps["features"].add("detailed_prompts")
    
    if "witch" in roles:
        caps["features"].add("personality_flavor")
        
    if "scrapyard" in roles:
        caps["features"].add("creator_features")
        
    if "pullstrings" in roles:
        caps["features"].add("memory_control")

    return caps

async def check_paywall(ctx_or_message: Any, feature: str, **kwargs) -> Tuple[bool, str]:
    """
    Comprehensive paywall check.
    kwargs can include 'edit_level' for art edits.
    """
    user = ctx_or_message.author
    caps = await get_user_capabilities(user)
    
    if caps["is_creator"]:
        return True, "OK"

    # 1. Feature permission checks
    if feature == "detailed_prompts" and "detailed_prompts" not in caps["features"]:
        return False, "You need the p̷r̷o̷m̷p̷t̷e̷r̷ ✍️ role for highly detailed prompts."

    if feature == "memory_control" and "memory_control" not in caps["features"]:
        return False, "You need the p̷u̷l̷l̷s̷t̷r̷i̷n̷g̷s̷ 🧠 role for memory control features."

    # 2. Quota checks
    if feature in ["chat", "art"]:
        current = _usage_store.get_usage(str(user.id), feature)
        limit = caps["limits"].get(feature, 0)
        if current >= limit:
            tier_name = "Premium" if limit > 20 else "Free"
            return False, f"Daily {feature} limit reached ({current}/{limit}). Upgrade your tier for more!"

    if feature == "art_edit":
        level = kwargs.get("edit_level", 1)
        if level not in caps["edit_levels"] and level not in range(1, 11):
            # If level is out of bounds 1-10
            return False, "Invalid edit level. Must be 1-10."
        
        if level in range(7, 11):
            # High level edit check
            current_high = _usage_store.get_usage(str(user.id), "high_edit")
            limit_high = caps["limits"].get("high_edit", 0)
            if current_high >= limit_high:
                return False, f"Daily high-level edit limit reached ({current_high}/{limit_high})."
        elif level in range(4, 7):
            # Mid level check
            if level not in caps["edit_levels"]:
                return False, "You need g̷l̷i̷t̷c̷h̷ ⚡ or r̷e̷n̷d̷e̷r̷e̷r̷ 🎨 for mid-level edits (4-6)."
        else:
            # Low level (1-3)
            if level not in caps["edit_levels"]:
                return False, "You do not have access to these edit levels."

    return True, "OK"

def record_usage(user_id: int, feature: str):
    _usage_store.increment_usage(str(user_id), feature)