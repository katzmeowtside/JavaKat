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
from services.permissions.paywall import check_paywall, record_usage, get_user_capabilities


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

        target_user_id = 1460779123700924644
        target_guild_id = 1454204272366325925
        is_creator = (CREATOR_ID == message.author.id)

        # Restriction: Only interact with targeted user in target server (and creator)
        if not is_creator:
            if not message.guild or message.guild.id != target_guild_id:
                return
            if message.author.id != target_user_id:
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
            
        if len(content_text) > 400:
            allowed, reason = await check_paywall(message, "detailed_prompts")
            if not allowed:
                await message.reply(f"🛑 {reason} (Prompt too long for free tier)")
                return

        # ----- AI CHAT ONLY BELOW THIS LINE -----

        is_creator = (CREATOR_ID == message.author.id)
        guild_id_str = str(message.guild.id) if message.guild else "dm"

        current_prompt = get_system_prompt()

        # Get capabilities for personality and features
        caps = await get_user_capabilities(message.author)

        if "personality_flavor" in caps["features"]:
            current_prompt += (
                "\n\n🔮 WITCH MODE ACTIVE:\n"
                "The user has the Witch role. Lean harder into occult themes, tarot symbolism, "
                "lore, and ritualistic language where appropriate. Be a bit more mystical "
                "while keeping your sharp Katbot edge.\n"
            )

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
            
            # (Chat usage recording removed as per 'do not paywall general chat' request)
            # record_usage(message.author.id, "chat")

            mems = re.findall(r"\[MEMORY:\s*(.*?)\]", reply)
            for m in mems:
                self.memory_store.save_personal_memory(str(message.author.id), m.strip())
            reply = re.sub(r"\[MEMORY:.*?\]", "", reply).strip()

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

    @commands.command(name="redo")
    async def redo(self, ctx: commands.Context):
        """Re-generates the last AI response. (Requires p̷u̷l̷l̷s̷t̷r̷i̷n̷g̷s̷ 🧠)"""
        allowed, reason = await check_paywall(ctx, "memory_control")
        if not allowed:
            await ctx.reply(f"🛑 {reason}")
            return

        key = convo_key(ctx.message)
        hist = self.history[key]
        if len(hist) < 2:
            await ctx.reply("Nothing to redo.")
            return

        # Remove the last assistant message
        if hist[-1]["role"] == "assistant":
            hist.pop()
        
        # Now the last message is the user message. 
        # We trigger on_message again by spoofing a message or just calling a helper.
        # Simplest: remove it, then re-send it.
        last_user_msg = hist.pop()
        
        # Re-inject it and trigger
        ctx.message.content = last_user_msg["content"]
        await self.on_message(ctx.message)

    @commands.command(name="rewind")
    async def rewind(self, ctx: commands.Context, turns: int = 1):
        """Removes the last X turns from conversation history. (Requires p̷u̷l̷l̷s̷t̷r̷i̷n̷g̷s̷ 🧠)"""
        allowed, reason = await check_paywall(ctx, "memory_control")
        if not allowed:
            await ctx.reply(f"🛑 {reason}")
            return

        key = convo_key(ctx.message)
        hist = self.history[key]
        
        removed = 0
        for _ in range(turns * 2): # Each turn is 2 messages (user + assistant)
            if hist:
                hist.pop()
                removed += 1
            else:
                break
        
        await ctx.reply(f"⏪ Rewound {removed // 2} turns.")

async def setup(bot: commands.Bot):
    await bot.add_cog(AIBrain(bot))