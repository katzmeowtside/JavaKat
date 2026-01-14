import os
import discord
from discord.ext import commands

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
        # ... (original reload logic) ...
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


    # ... (other original owner commands) ...
    @commands.command(name="at")
    @commands.is_owner()
    async def at(self, ctx: commands.Context, *, text: str):
        """Sends a message as the bot."""
        try:
            await ctx.message.delete()
        except (discord.errors.NotFound, discord.errors.Forbidden):
            pass
        await ctx.send(text)

    @commands.command(name="atreply")
    @commands.is_owner()
    async def atreply(self, ctx: commands.Context, *, text: str):
        """Replies to a message as the bot."""
        try:
            await ctx.message.delete()
        except (discord.errors.NotFound, discord.errors.Forbidden):
            pass
        if ctx.message.reference and isinstance(ctx.message.reference.resolved, discord.Message):
            await ctx.message.reference.resolved.reply(text, mention_author=False)
        else:
            await ctx.send(text)

async def setup(bot: commands.Bot):
    await bot.add_cog(OwnerCog(bot))