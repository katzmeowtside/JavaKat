import os
import discord
from discord.ext import commands
import json
from dotenv import load_dotenv
import sys

# --- Lock File & Env ---
load_dotenv()
print("OPENAI KEY LOADED:", bool(os.getenv("OPENAI_API_KEY")))

# --- Config ---
with open("config/bot_config.json", "r") as f:
    config = json.load(f)

# --- Intents ---
INTENTS = discord.Intents.default()
INTENTS.message_content = True
INTENTS.members = True

# --- Bot Class with Setup Hook ---
class MyBot(commands.Bot):
    async def setup_hook(self):
        cogs_to_load = [
            'cogs.core',
            'cogs.ai.ai_brain',
            'cogs.art.art',
            'cogs.misc.witchcraft',
            'cogs.misc.interactions',
            'cogs.mod.moderation',
            'cogs.owner.owner'
        ]
        for cog in cogs_to_load:
            try:
                await self.load_extension(cog)
                print(f"✅ Loaded {cog}")
            except Exception as e:
                print(f"⚠️  Could not load {cog}: {e}")

# --- Bot Instance ---
bot = MyBot(command_prefix="!k", intents=INTENTS, help_command=None)

# --- Global Restriction Check ---
@bot.check
async def globally_restrict_interactions(ctx):
    # Creator ID from services/ai/engine.py
    CREATOR_ID = 1429887737053581474
    TARGET_USER_ID = 1460779123700924644
    TARGET_GUILD_ID = 1454204272366325925

    if ctx.author.id == CREATOR_ID:
        return True

    if ctx.guild and ctx.guild.id == TARGET_GUILD_ID and ctx.author.id == TARGET_USER_ID:
        return True

    return False

# --- Main Execution ---
if __name__ == "__main__":
    token = os.getenv("DISCORD_TOKEN")
    if not token:
        raise RuntimeError("DISCORD_TOKEN is not set in your environment.")
    
    # The run.sh script handles the lock file now
    bot.run(token)