import discord
from discord.ext import commands
from typing import Optional

# Assuming the helper is in the same directory or accessible
from services.permissions.checks import is_server_mod_or_admin

class DMTool(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot

    @commands.command(name="dm", help="Sends a direct message to a user as the bot.")
    @commands.check(is_server_mod_or_admin)
    async def dm_user(self, ctx: commands.Context, user: discord.Member, *, message: str):
        """Sends a direct message to a user as the bot."""
        try:
            await user.send(message)
            await ctx.send(f"✅ DM sent to {user.mention}.")

        except discord.Forbidden:
            await ctx.send(f"❌ Could not DM {user.mention}. They likely have DMs blocked.")
        except Exception as e:
            await ctx.send(f"❌ An unexpected error occurred: {e}")

async def setup(bot: commands.Bot):
    # This cog is loaded by the main moderation.py
    pass