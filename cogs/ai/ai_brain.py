import os
import json
import asyncio
import random
import re
import base64
import io
from pathlib import Path
from collections import defaultdict, deque

import discord
from discord.ext import commands

from services.OpenAI.client import _openai_client
from services.ai.system_prompt import get_system_prompt
from services.ai.engine import get_creator_id, get_text_model, get_temperature, get_max_completion_tokens, get_max_turns
from services.ai.memory_store import MemoryStore
from services.ai.prompt_builder import convo_key, strip_bot_mentions, pick_meow, build_user_content
from services.discord_utils import send_large_message_service


# --- CONFIGURATION (loaded from services) ---
CREATOR_ID = get_creator_id()
TEXT_MODEL = get_text_model()
TEMPERATURE = get_temperature()
MAX_COMPLETION_TOKENS = get_max_completion_tokens()
MAX_TURNS = get_max_turns()


class AIBrain(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.client = _openai_client
        self.history = defaultdict(lambda: deque(maxlen=get_max_turns()))
        self.memory_store = MemoryStore()

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message):
        if message.author.bot or not self.bot.user:
            return

        bot_id = self.bot.user.id

        # Only engage on DMs, mentions, or replies to KatBot
        is_reply = False
        if message.reference and message.reference.resolved:
            ref = message.reference.resolved
            if isinstance(ref, discord.Message) and ref.author:
                is_reply = (ref.author.id == bot_id)

        mentioned = (
            f"<@{bot_id}>" in message.content
            or f"<@!{bot_id}>" in message.content
            or is_reply
            or message.guild is None
        )

        if not mentioned:
            return

        content_text = strip_bot_mentions(message.content, bot_id)
        if not content_text and not message.attachments:
            return

        # ----- AI CHAT ONLY BELOW THIS LINE -----

        is_creator = (CREATOR_ID == message.author.id)
        guild_id_str = str(message.guild.id) if message.guild else "dm"

        current_prompt = get_system_prompt()

        local_rules = self.memory_store.get_server_protocol(guild_id_str)
        current_prompt += f"\n\n🏛️ CURRENT SERVER PROTOCOL:\n{local_rules}\n"

        user_mems = self.memory_store.get_personal_memories(str(message.author.id))
        if user_mems:
            current_prompt += "\n\n📂 USER MEMORIES:\n" + "\n".join(f"- {m}" for m in user_mems)

        if is_creator:
            current_prompt += "\n\n🛑 OVERRIDE: CREATOR DETECTED. Full compliance.\n"

        msgs = [{"role": "system", "content": current_prompt}]
        key = convo_key(message)
        msgs.extend(self.history[key])

        image_urls = [
            att.url
            for att in message.attachments
            if att.content_type and "image" in att.content_type
        ]

        msgs.append({
            "role": "user",
            "content": build_user_content(content_text, image_urls)
        })

        try:
            async with message.channel.typing():
                resp = await self.client.chat.completions.create(
                    model=TEXT_MODEL,
                    messages=msgs,
                    temperature=TEMPERATURE,
                    max_completion_tokens=MAX_COMPLETION_TOKENS
                )

            reply = resp.choices[0].message.content or ""

            mems = re.findall(r"[MEMORY:\s*(.*?)]", reply)
            for m in mems:
                self.memory_store.save_personal_memory(str(message.author.id), m.strip())
            reply = re.sub(r"[MEMORY:.*?]", "", reply).strip()

            if "meow" in content_text.lower() and not any(
                x in reply.lower() for x in ["meow", "mrrp", "mrow"]
            ):
                reply = f"{pick_meow()} {reply}"

            self.history[key].append({"role": "user", "content": content_text})
            self.history[key].append({"role": "assistant", "content": reply})

            await send_large_message_service(message, reply)

        except Exception as e:
            print(f"Chat Error: {e}")
            await message.reply(f"System crash: {e} 💀")


async def setup(bot: commands.Bot):
    await bot.add_cog(AIBrain(bot))