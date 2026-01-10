import os
from openai import AsyncOpenAI

def get_openai_client() -> AsyncOpenAI | None:
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
    if not OPENAI_API_KEY:
        return None
    return AsyncOpenAI(api_key=OPENAI_API_KEY)

_openai_client = get_openai_client()

def get_katbot_image_edit_model() -> str:
    return os.getenv("KATBOT_IMAGE_MODEL", "gpt-image-1")