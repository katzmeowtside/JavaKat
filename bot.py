import os
import asyncio
import discord
import time
from discord.ext import commands, tasks
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
import sys

LOCK_FILE = "bot.lock"

if os.path.exists(LOCK_FILE):
    with open(LOCK_FILE, "r") as f:
        try:
            old_pid = int(f.read())
            os.kill(old_pid, 0)
            print(f"Another instance is already watching. PID: {old_pid}. Aborting.")
            sys.exit(1)
        except (OSError, ValueError):
            os.remove(LOCK_FILE)

with open(LOCK_FILE, "w") as f:
    f.write(str(os.getpid()))

load_dotenv()

# --- 1. UPDATED: Check for OpenAI Key instead of Groq ---
print("OPENAI KEY LOADED:", bool(os.getenv("OPENAI_API_KEY")))

import json

# --- CONFIGURATION ---
with open("config/bot_config.json", "r") as f:
    config = json.load(f)

WELCOME_CHANNEL_ID = config.get("WELCOME_CHANNEL_ID")
GUILD_ID_TO_MONITOR = config.get("GUILD_ID_TO_MONITOR")

# --- SETUP ---
INTENTS = discord.Intents.default()
INTENTS.message_content = True
INTENTS.members = True

bot = commands.Bot(
    command_prefix=commands.when_mentioned_or("!k"),
    intents=INTENTS
)



# --- MAIN EXECUTION ---
async def main():
    async with bot:
        # Manually specified list of cogs to load
        cogs_to_load = [
            'cogs.core',
            'cogs.ai.ai_brain',
            'cogs.art.art',
            'cogs.misc.witchcraft',
            'cogs.mod.moderation',
            'cogs.owner.owner'
        ]
        for cog in cogs_to_load:
            try:
                await bot.load_extension(cog)
                print(f"✅ Loaded {cog}")
            except Exception as e:
                print(f"⚠️ Could not load {cog}: {e}")

        token = os.getenv("DISCORD_TOKEN")
        if not token:
            raise RuntimeError("DISCORD_TOKEN is not set in your environment.")

        await bot.start(token)

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Bot stopped.")
