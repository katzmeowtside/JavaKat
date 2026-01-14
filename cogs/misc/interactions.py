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
        # Interaction with specific user removed by request.
        return

    @poke_user_loop.before_loop
    async def before_poke_loop(self):
        await self.bot.wait_until_ready()

    @commands.command(name="testpoke", hidden=True)
    @commands.is_owner()
    async def test_poke(self, ctx: commands.Context):
        """Manually triggers the interaction event for testing."""
        await ctx.send("Interactions have been disabled.")

async def setup(bot: commands.Bot):
    await bot.add_cog(Interactions(bot))
