import discord
from discord.ext import commands

async def is_server_mod_or_admin(ctx: commands.Context) -> bool:
    # Check if we're in a guild context
    if not ctx.guild:
        return False

    # Check if the user is the bot owner
    if await ctx.bot.is_owner(ctx.author):
        return True
    
    # Check for server owner or administrator permission
    if ctx.author.guild_permissions.administrator or ctx.author.id == ctx.guild.owner_id:
        return True

    # Check for a "Mod" or "Admin" role (case-insensitive)
    mod_roles = [role for role in ctx.author.roles if role.name.lower() in ("mod", "admin")]
    return len(mod_roles) > 0
