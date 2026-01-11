import discord
from discord.ext import commands
from typing import Optional

# Assuming the helper is in the same directory or accessible
from .moderation import is_server_mod_or_admin_slash 

class DMTool(commands.Cog):
    def __init__(self, bot: discord.Bot):
        self.bot = bot
    
    # All moderation commands will be part of the 'mod' group
    mod_group = discord.SlashCommandGroup(
        "mod", 
        "Moderation commands for server management.",
        default_member_permissions=discord.Permissions(manage_messages=True)
    )

    @mod_group.command(name="dm", description="Sends a direct message to a user as the bot.")
    @commands.check(is_server_mod_or_admin_slash)
    async def dm_user(self, ctx: discord.ApplicationContext,
                      user: discord.Option(discord.Member, "The user to send a message to."),
                      message: discord.Option(str, "The content of the message."),
                      embed: discord.Option(bool, "Send as an embed.", default=False)):
        
        try:
            if embed:
                emb = discord.Embed(description=message, color=discord.Color.blue())
                await user.send(embed=emb)
            else:
                await user.send(message)

            await ctx.respond(f"✅ DM sent to {user.mention}.", ephemeral=True)

        except discord.Forbidden:
            await ctx.respond(f"❌ Could not DM {user.mention}. They likely have DMs blocked.", ephemeral=True)
        except Exception as e:
            await ctx.respond(f"❌ An unexpected error occurred: {e}", ephemeral=True)

async def setup(bot: discord.Bot):
    # This cog is loaded by the main moderation.py, so it doesn't need to be added to the bot here.
    # However, to make it work standalone or if loaded directly, we would use:
    # bot.add_cog(DMTool(bot))
    pass # No setup needed as it's part of the moderation cog bundle