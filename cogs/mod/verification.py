import discord
from discord.ext import commands, tasks
from datetime import datetime, timedelta, timezone
from services.storage.json_store import JsonStore

class Verification(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.config_store = JsonStore("server_configs.json")
        self.verification_check.start()
        print("✅ Verification cog loaded.")

    def cog_unload(self):
        self.verification_check.cancel()

    @tasks.loop(minutes=1)
    async def verification_check(self):
        for guild in self.bot.guilds:
            # We can optionally check if verification is enabled for this guild
            # For now, we'll check if a 'verification_channel' or similar is configured
            # OR we can just apply it if the user enabled it. 
            # Given the specific request, I'll add a check for the specific logic.
            
            guild_config = self.config_store.get(str(guild.id), {})
            # If the user hasn't explicitly enabled it, we might want to skip. 
            # However, the user asked for this specifically. 
            # To be safe and reusable, I'll look for a config. 
            # I will set the config for their guild ID in the next step.
            if not guild_config.get("verification_enabled", False):
                continue
                
            grace_period_minutes = guild_config.get("verification_grace_period", 15)
            
            # Iterate over members
            # Note: chunk_guilds_at_startup should be True or we need intent.members
            # We already have intent.members = True in bot.py
            
            for member in guild.members:
                if member.bot:
                    continue

                # Check roles. Everyone has @everyone (1 role).
                if len(member.roles) > 1:
                    continue
                
                # Check join time
                if not member.joined_at:
                    continue
                    
                # Ensure joined_at is timezone-aware
                joined_at = member.joined_at
                now = datetime.now(timezone.utc)
                
                if (now - joined_at) > timedelta(minutes=grace_period_minutes):
                    try:
                        await member.kick(reason="Failed to verify in time.")
                        self._log_kick(guild, member)
                    except discord.Forbidden:
                        print(f"Failed to kick {member} in {guild.name}: Missing Permissions.")
                    except Exception as e:
                        print(f"Error kicking {member}: {e}")

    def _log_kick(self, guild: discord.Guild, member: discord.Member):
        # We can hook into the existing logging cog if we want, or just print
        # The existing logging cog listens to on_member_remove, so it should catch it automatically!
        # However, we can add a specific log if we want to be verbose.
        pass

    @commands.command(name="enableverification")
    @commands.has_permissions(administrator=True)
    async def enable_verification(self, ctx: commands.Context, grace_period: int = 15):
        """Enables auto-kick for unverified members (members with no roles).
        grace_period: Time in minutes before kicking (default 15).
        """
        guild_id_str = str(ctx.guild.id)
        guild_config = self.config_store.get(guild_id_str, {})
        guild_config["verification_enabled"] = True
        guild_config["verification_grace_period"] = grace_period
        self.config_store.set(guild_id_str, guild_config)
        await ctx.send(f"✅ Verification auto-kick enabled. Unverified members will be kicked after {grace_period} minutes.")

    @commands.command(name="disableverification")
    @commands.has_permissions(administrator=True)
    async def disable_verification(self, ctx: commands.Context):
        """Disables auto-kick for unverified members."""
        guild_id_str = str(ctx.guild.id)
        guild_config = self.config_store.get(guild_id_str, {})
        guild_config["verification_enabled"] = False
        self.config_store.set(guild_id_str, guild_config)
        await ctx.send("✅ Verification auto-kick disabled.")

    @verification_check.before_loop
    async def before_verification_check(self):
        await self.bot.wait_until_ready()

async def setup(bot: commands.Bot):
    await bot.add_cog(Verification(bot))
