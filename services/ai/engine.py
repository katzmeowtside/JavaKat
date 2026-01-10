import os

def get_text_model() -> str:
    return os.getenv("KATBOT_TEXT_MODEL", "gpt-5-mini")

def get_image_model() -> str:
    return os.getenv("KATBOT_IMAGE_MODEL", "gpt-image-1-mini")

def get_creator_id() -> int:
    return 1429887737053581474

def get_temperature() -> float:
    return 1.0

def get_max_completion_tokens() -> int:
    return 1500

def get_max_turns() -> int:
    return 15