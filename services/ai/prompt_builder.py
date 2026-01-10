import discord
import random

def convo_key(message: discord.Message) -> str:
    return f"user:{message.author.id}"

def strip_bot_mentions(text: str, bot_id: int) -> str:
    return text.replace(f"<@{bot_id}>", "").replace(f"<@!{bot_id}>", "").strip()

def pick_meow() -> str:
    return random.choice(["meow", "mrow", "mrrp", "rraaaow", "prrr", "hisss"])

def build_user_content(user_text: str, image_urls: list[str]):
    if not image_urls:
        return user_text
    content = [{"type": "text", "text": user_text or ""}]
    for url in image_urls:
        content.append({"type": "image_url", "image_url": {"url": url}})
    return content
