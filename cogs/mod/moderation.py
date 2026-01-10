import discord
from discord.ext import commands, tasks
from services.permissions.access import is_server_mod_or_admin
import json
import time
import asyncio
from datetime import datetime, timedelta, timezone

class Moderation(commands.Cog, name="Moderation"):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.spam_tracker = {}
        with open("config/bot_config.json", "r") as f:
            self.config = json.load(f)

    def cog_unload(self):
        self.kick_lurkers.cancel()

    @tasks.loop(minutes=420)
    async def kick_lurkers(self):
        await self.bot.wait_until_ready() # Wait until the bot is ready
        guild = self.bot.get_guild(self.config.get("GUILD_ID_TO_MONITOR"))

        if not guild:
            print(f"⚠️ Could not find server with ID {self.config.get('GUILD_ID_TO_MONITOR')}. Check your ID.")
            return

        threshold = datetime.now(timezone.utc) - timedelta(hours=24)

        for member in guild.members:
            if member.bot:
                continue

            if member.guild_permissions.administrator:
                continue

            if len(member.roles) > 1:
                continue

            if member.joined_at and member.joined_at < threshold:
                try:
                    await member.kick(reason="Lurked for 24h without verification.")
                    print(f"🥾 Kicked {member.name} (No roles, >24h tenure).")
                except discord.Forbidden:
                    print(f"❌ Tried to kick {member.name} but missed (Permission Error).")

    @commands.Cog.listener()
    async def on_ready(self):
        print("Moderation cog ready.")
        if not self.kick_lurkers.is_running():
            self.kick_lurkers.start()
            print("Kick Lurkers task started.")

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message):
        if message.author.bot:
            return

        author_id = message.author.id
        current_time = time.time()

        if author_id not in self.spam_tracker:
            self.spam_tracker[author_id] = []

        self.spam_tracker[author_id] = [t for t in self.spam_tracker[author_id] if current_time - t < 5]
        self.spam_tracker[author_id].append(current_time)

        if len(self.spam_tracker[author_id]) > 5:
            try:
                await message.delete()
            except discord.Forbidden:
                pass
            await message.channel.send(
                f"{message.author.mention} You're typing faster than you're thinking. Slow down."
            )
            return
        
        # This is important to allow commands to be processed
        await self.bot.process_commands(message)


    @commands.Cog.listener()
    async def on_member_join(self, member):
        await asyncio.sleep(1)
        channel = member.guild.get_channel(self.config.get("WELCOME_CHANNEL_ID"))

        if channel:
            await channel.send(
                f"Welcome to ** ●○〖U̷n̷s̷t̷a̷b̷l̷e̷ ̷D̷i̷f̷f̷u̷s̷i̷o̷n̷〗○● **{member.mention}.\\n"
                "Read <#1454217418158243982> and react at <#1454217612899782719> to unlock the server.\\n\\n"
                "This server is for people who actually touch the tools instead of just talking about them.\\n"
                "We post real outputs, real prompts, real mistakes, and the occasional accident that teaches you more than a perfect render ever could. No hype.\\n\\n"
                "KatBot (that's me!), the server owner’s AI, hangs out here too.\\n"
                "To summon me in any channel, just mention me! <@KatBot#1991>\\n\\n"
                "There’s general chat, voice channels, and multiple Cat Spawn bot zones because chaos needs enrichment.\\n\\n"
                "If you’re into AI that mostly works, occasionally breaks in interesting ways, and a community that treats experimentation like practice instead  of magic... you're in the right place.\\n"
                "Nothing is guaranteed. That’s the fun part."
            )
    
    @commands.command(name="nuke")
    @commands.check(lambda ctx: isinstance(ctx.author, discord.Member) and is_server_mod_or_admin(ctx.author, ctx.cog.bot.owner_id))
    async def nuke_user(self, ctx: commands.Context, member: discord.Member, amount: int = 100):
        """Deletes a specified number of messages from a user."""
        if amount <= 0:
            await ctx.send("If you don't want to delete anything, stop wasting my time. 🙄", delete_after=5)
            return

        def is_target(m: discord.Message) -> bool:
            return m.author == member

        deleted = await ctx.channel.purge(limit=amount, check=is_target)
        await ctx.send(
            f"Nuked {len(deleted)} messages from {member.display_name}. ☢️",
            delete_after=5,
        )

    @commands.command(name="purge")
    @commands.check(lambda ctx: isinstance(ctx.author, discord.Member) and is_server_mod_or_admin(ctx.author, ctx.cog.bot.owner_id))
    async def purge(self, ctx: commands.Context, amount: int):
        """Deletes a specified number of messages from the channel."""
        if amount <= 0:
            await ctx.send("Give me a real number. I can't delete nothing. 🙄", delete_after=5)
            return

        deleted = await ctx.channel.purge(limit=amount + 1)
        await ctx.send(f"Purged {len(deleted) - 1} messages. 🧹", delete_after=5)

    # ---------- ERRORS ----------
    @nuke_user.error
    async def nuke_error(self, ctx: commands.Context, error):
        if isinstance(error, commands.CheckFailure):
            await ctx.send("No nuke clearance. 🖕", delete_after=5)
        elif isinstance(error, commands.MemberNotFound):
            await ctx.send("Mention a real user.", delete_after=5)

    @purge.error
    async def purge_error(self, ctx: commands.Context, error):
        if isinstance(error, commands.CheckFailure):
            await ctx.send("No purge clearance. 🖕", delete_after=5)


async def setup(bot: commands.Bot):
    await bot.add_cog(Moderation(bot))
