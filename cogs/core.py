import discord
from discord.ext import commands
from services.inspire.prompt_gen import InspirePromptGen
import os

_INSPIRE_GEN = InspirePromptGen(
    state_path=os.path.join("data", "inspire", "state.json")
)

class Core(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot

    @commands.command(name="inspire")
    async def inspire(self, ctx: commands.Context):
        """Gets a random inspire prompt."""
        await ctx.send(_INSPIRE_GEN.unique_prompt())

async def setup(bot: commands.Bot):
    await bot.add_cog(Core(bot))
