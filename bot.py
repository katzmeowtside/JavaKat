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

# --- Bot Instance ---
# Reverting to a prefix-based bot
bot = commands.Bot(command_prefix="!k", intents=INTENTS)

# --- Event: On Ready ---
@bot.event
async def on_ready():
    print(f"✅ Logged in as {bot.user}")
    print("🤖 Bot is ready and listening for !k commands.")

# --- Ping Command ---
@bot.command(name="ping")
async def ping(ctx: commands.Context):
    await ctx.send("Pong!")

# --- Cog Loading ---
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
        bot.load_extension(cog)
        print(f"✅ Loaded {cog}")
    except Exception as e:
        print(f"⚠️  Could not load {cog}: {e}")

# --- Main Execution ---
if __name__ == "__main__":
    token = os.getenv("DISCORD_TOKEN")
    if not token:
        raise RuntimeError("DISCORD_TOKEN is not set in your environment.")
    
    # The run.sh script handles the lock file now
    bot.run(token)