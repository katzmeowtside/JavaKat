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

    @commands.command(name="help")
    async def help_command(self, ctx: commands.Context):
        """Displays the bot's command list."""
        try:
            with open("katbotcommands.txt", "r", encoding="utf-8") as f:
                commands_text = f.read()
            
            # Split into chunks if it exceeds Discord's 2000 character limit
            if len(commands_text) > 2000:
                for i in range(0, len(commands_text), 1900):
                    await ctx.send(f"```md\n{commands_text[i:i+1900]}\n```")
            else:
                await ctx.send(f"```md\n{commands_text}\n```")
        except FileNotFoundError:
            await ctx.send("❌ Command list file not found.")
        except Exception as e:
            await ctx.send(f"⚠️ An error occurred while reading the command list: {e}")

async def setup(bot: commands.Bot):
    await bot.add_cog(Core(bot))