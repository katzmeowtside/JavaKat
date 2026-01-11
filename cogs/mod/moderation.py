import discord
from discord.ext import commands, tasks
import asyncio
from typing import Optional

# Import sub-cogs
from .dm_tool import DMTool
from .editable_posts import EditablePosts
from .reactrole.core import ReactRole
from .logging import Logging
# Note: The main Moderation commands (nuke, purge) and listeners are now directly in this main cog.

class Moderation(commands.Cog):
    def __init__(self, bot: discord.Bot):
        self.bot = bot
        self.spam_tracker = {}
        # We can load bot_config if needed, but tasks like kick_lurkers are removed for now.

    # --- Slash Command Group ---
    mod = discord.SlashCommandGroup(
        "mod", 
        "Moderation commands for server management.",
        default_member_permissions=discord.Permissions(manage_messages=True)
    )

    @mod.command(name="nuke", description="Deletes a specified number of messages from a user.")
    @commands.check(is_server_mod_or_admin_slash) # Assuming a slash-compatible check
    async def nuke_user(self, ctx: discord.ApplicationContext,
                        user: discord.Option(discord.Member, "The user whose messages to delete."),
                        amount: discord.Option(int, "Number of messages to check.", default=100)):
        await ctx.defer(ephemeral=True)
        
        def is_target(m: discord.Message) -> bool:
            return m.author.id == user.id

        deleted = await ctx.channel.purge(limit=amount, check=is_target)
        await ctx.followup.send(f"☢️ Nuked {len(deleted)} messages from {user.display_name}.", ephemeral=True)

    @mod.command(name="purge", description="Deletes a specified number of messages from the channel.")
    @commands.check(is_server_mod_or_admin_slash)
    async def purge(self, ctx: discord.ApplicationContext,
                    amount: discord.Option(int, "Number of messages to delete.")):
        if amount <= 0:
            await ctx.respond("Please provide a number greater than 0.", ephemeral=True)
            return
            
        await ctx.defer(ephemeral=True)
        deleted = await ctx.channel.purge(limit=amount)
        await ctx.followup.send(f"🧹 Purged {len(deleted)} messages.", ephemeral=True)

    # --- Event Listeners (like anti-spam) ---
    # on_message listener removed for slash command conversion

# --- Helper functions for permissions (must be defined outside the class) ---
async def is_server_mod_or_admin_slash(ctx: discord.ApplicationContext) -> bool:
    # In ApplicationContext, author is the user/member object directly.
    # owner_id needs to be accessible, maybe passed during init or attached to bot.
    owner_id = ctx.bot.owner_id if hasattr(ctx.bot, 'owner_id') else None # Fallback
    
    # Check if we're in a guild context
    if not isinstance(ctx.author, discord.Member):
        return False # Or check if it's the owner for DMs

    # Check if the user is the bot owner
    if ctx.author.id == owner_id:
        return True
    
    # Check for server owner or administrator permission
    if ctx.author.guild_permissions.administrator or ctx.author.id == ctx.guild.owner_id:
        return True

    # Check for a "Mod" or "Admin" role (case-insensitive)
    mod_roles = [role for role in ctx.author.roles if role.name.lower() in ("mod", "admin")]
    return len(mod_roles) > 0


# --- Setup Function ---
async def setup(bot: discord.Bot):
    # This main cog contains the core mod commands now
    await bot.add_cog(Moderation(bot))
    
    # Load other related cogs
    await bot.add_cog(DMTool(bot))
    await bot.add_cog(EditablePosts(bot))
    await bot.add_cog(ReactRole(bot))
    await bot.add_cog(Logging(bot))
