import discord
from discord.ext import commands, tasks
import random

class Interactions(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.poke_user_loop.start()

    def cog_unload(self):
        self.poke_user_loop.cancel()

    @tasks.loop(minutes=60)
    async def poke_user_loop(self):
        # 20% chance to execute
        if random.random() >= 0.2:
            return

        target_user_id = 1460779123700924644
        target_guild_id = 1454204272366325925
        
        # Playful/provoking messages
        # Interactions from NotStorm (Human) to StormDrain.sys (Cat)
        messages = [
            f"*laser pointer* <@{target_user_id}>",
            f"*sparkleball* <@{target_user_id}>",
            f"*pointing at* <@{target_user_id}>",
            f"*petting* <@{target_user_id}>",
            f"*picking up* <@{target_user_id}>",
            f"*poking* <@{target_user_id}>",
            f"*booping* <@{target_user_id}>",
        ]

        # Get the specific target guild
        guild = self.bot.get_guild(target_guild_id)
        if not guild:
            print(f"Target guild {target_guild_id} not found.")
            return

        # Select a random text channel where the bot can send messages
        excluded_category_id = 1454204555796549746
        available_channels = [
            ch for ch in guild.text_channels 
            if ch.permissions_for(guild.me).send_messages and ch.category_id != excluded_category_id
        ]

        if available_channels:
            channel = random.choice(available_channels)
            try:
                await channel.send(random.choice(messages))
            except Exception as e:
                print(f"Failed to send interaction message in {channel.name}: {e}")

    @poke_user_loop.before_loop
    async def before_poke_loop(self):
        await self.bot.wait_until_ready()

    @commands.command(name="testpoke", hidden=True)
    @commands.is_owner()
    async def test_poke(self, ctx: commands.Context):
        """Manually triggers the interaction event for testing."""
        target_guild_id = 1454204272366325925
        if not ctx.guild or ctx.guild.id != target_guild_id:
            await ctx.send(f"❌ This command can only be used in the target server ({target_guild_id}).")
            return

        await ctx.send("Initiating test poke sequence...")
        
        target_user_id = 1460779123700924644
        # Interactions from NotStorm (Human) to StormDrain.sys (Cat)
        messages = [
            f"*laser pointer* <@{target_user_id}>",
            f"*sparkleball* <@{target_user_id}>",
            f"*pointing at* <@{target_user_id}>",
            f"*petting* <@{target_user_id}>",
            f"*picking up* <@{target_user_id}>",
            f"*poking* <@{target_user_id}>",
            f"*booping* <@{target_user_id}>",
        ]

        # Use the current guild (already verified above)
        guild = ctx.guild
        if not guild:
            await ctx.send("❌ This command must be used in a server.")
            return

        # Select a random text channel where the bot can send messages
        excluded_category_id = 1454204555796549746
        available_channels = [
            ch for ch in guild.text_channels 
            if ch.permissions_for(guild.me).send_messages and ch.category_id != excluded_category_id
        ]

        if available_channels:
            channel = random.choice(available_channels)
            try:
                await channel.send(random.choice(messages))
                await ctx.send(f"✅ Message sent to {channel.mention}")
            except Exception as e:
                await ctx.send(f"❌ Failed to send in {channel.name}: {e}")
        else:
            await ctx.send("❌ No available channels found.")

async def setup(bot: commands.Bot):
    await bot.add_cog(Interactions(bot))
