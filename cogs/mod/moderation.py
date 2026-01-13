import discord
from discord.ext import commands
import asyncio
from typing import Optional

# Import sub-cogs
from .dm_tool import DMTool
from .editable_posts import EditablePosts
from .reactrole.core import ReactRole
from .logging import Logging
from .welcome import Welcome
from .verification import Verification

from services.permissions.checks import is_server_mod_or_admin

class Moderation(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.spam_tracker = {}

    @commands.command(name="nuke", help="Deletes a specified number of messages from a user.")
    @commands.check(is_server_mod_or_admin)
    async def nuke_user(self, ctx: commands.Context, user: discord.Member, amount: int = 100):
        """Deletes a specified number of messages from a user."""
        def is_target(m: discord.Message) -> bool:
            return m.author.id == user.id

        async with ctx.typing():
            deleted = await ctx.channel.purge(limit=amount, check=is_target)
            msg = await ctx.send(f"☢️ Nuked {len(deleted)} messages from {user.display_name}.")
            await asyncio.sleep(5)
            await msg.delete()

    @commands.command(name="purge", help="Deletes a specified number of messages from the channel.")
    @commands.check(is_server_mod_or_admin)
    async def purge(self, ctx: commands.Context, amount: int):
        """Deletes a specified number of messages from the channel."""
        if amount <= 0:
            await ctx.send("Please provide a number greater than 0.")
            return
            
        async with ctx.typing():
            deleted = await ctx.channel.purge(limit=amount)
            msg = await ctx.send(f"🧹 Purged {len(deleted)} messages.")
            await asyncio.sleep(5)
            await msg.delete()

# --- Setup Function ---
async def setup(bot: commands.Bot):
    # This main cog contains the core mod commands now
    await bot.add_cog(Moderation(bot))
    
    # Load other related cogs
    await bot.add_cog(DMTool(bot))
    await bot.add_cog(EditablePosts(bot))
    await bot.add_cog(ReactRole(bot))
    await bot.add_cog(Logging(bot))
    await bot.add_cog(Welcome(bot))
    await bot.add_cog(Verification(bot))
