import os
import discord
from discord.ext import commands
from services.inspire.prompt_gen import InspirePromptGen

_INSPIRE_GEN = InspirePromptGen(
    state_path=os.path.join("data", "inspire", "state.json")
)

class OwnerCog(commands.Cog, name="Owner"):
    def __init__(self, bot: commands.Bot):
        self.bot = bot

    @commands.command()
    @commands.is_owner()
    async def shutdown(self, ctx: commands.Context):
        """Shuts down the bot."""
        await ctx.send("Shutting down.")
        await self.bot.close()

    @commands.command()
    @commands.is_owner()
    async def reload(self, ctx: commands.Context):
        """Reloads all cogs."""
        extensions = []
        for path, subdirs, files in os.walk('./cogs'):
            if 'cogs/archieve' in path:
                continue
            for name in files:
                if name.endswith('.py') and not name.startswith('__'):
                    ext_path = os.path.join(path, name).replace('./', '').replace('/', '.').replace('\\', '.')[:-3]
                    extensions.append(ext_path)
        failed = []
        for ext in extensions:
            try:
                await self.bot.reload_extension(ext)
            except Exception as e:
                failed.append(f"{ext}: {type(e).__name__}: {e}")

        if failed:
            await ctx.send(f"Reloaded. Failed: {', '.join(failed)}")
        else:
            await ctx.send(f"Reloaded successfully. PID={os.getpid()}")

    @commands.command(name="at")
    @commands.is_owner()
    async def at(self, ctx: commands.Context, *, text: str):
        """Sends a message as the bot."""
        await ctx.message.delete()
        await ctx.send(text)

    @commands.command(name="atreply")
    @commands.is_owner()
    async def atreply(self, ctx: commands.Context, *, text: str):
        """Replies to a message as the bot."""
        await ctx.message.delete()
        if ctx.message.reference and isinstance(ctx.message.reference.resolved, discord.Message):
            await ctx.message.reference.resolved.reply(text, mention_author=False)
        else:
            await ctx.send(text)

    @commands.command(name="inspire_reset")
    @commands.is_owner()
    async def inspire_reset(self, ctx: commands.Context):
        """Resets the inspire prompt generator."""
        _INSPIRE_GEN.reset()
        await ctx.send("Inspiration reset.")

async def setup(bot: commands.Bot):
    await bot.add_cog(OwnerCog(bot))
