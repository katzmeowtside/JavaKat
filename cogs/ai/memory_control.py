import discord
from discord.ext import commands
from services.ai.memory_store import MemoryStore
from services.permissions.paywall import check_paywall

class MemoryControl(commands.Cog, name="Memory"):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.memory_store = MemoryStore()

    async def cog_check(self, ctx: commands.Context):
        # All commands in this cog require memory_control capability
        allowed, reason = await check_paywall(ctx, "memory_control")
        if not allowed:
            await ctx.reply(f"🛑 {reason}")
            return False
        return True

    @commands.group(name="memory", invoke_without_command=True)
    async def memory_group(self, ctx: commands.Context):
        """Manage KatBot's memories about you. (Requires p̷u̷l̷l̷s̷t̷r̷i̷n̷g̷s̷ 🧠)"""
        await ctx.send_help(ctx.command)

    @memory_group.command(name="list")
    async def memory_list(self, ctx: commands.Context):
        """List all memories KatBot has about you."""
        mems = self.memory_store.get_personal_memories(str(ctx.author.id))
        if not mems:
            await ctx.reply("I don't remember anything specific about you yet.")
            return
        
        formatted = "\n".join(f"{i}: {m}" for i, m in enumerate(mems))
        await ctx.reply(f"🧠 **My memories of you:**\n{formatted}")

    @memory_group.command(name="add")
    async def memory_add(self, ctx: commands.Context, *, text: str):
        """Manually add a memory about yourself."""
        self.memory_store.save_personal_memory(str(ctx.author.id), text)
        await ctx.reply(f"✅ I'll remember that: *{text}*")

    @memory_group.command(name="forget")
    async def memory_forget(self, ctx: commands.Context, index: int):
        """Make KatBot forget a specific memory by its index."""
        success = self.memory_store.delete_personal_memory(str(ctx.author.id), index)
        if success:
            await ctx.reply(f"🗑️ Memory {index} forgotten.")
        else:
            await ctx.reply(f"❌ Could not find memory with index {index}.")

async def setup(bot: commands.Bot):
    await bot.add_cog(MemoryControl(bot))
