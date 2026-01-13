import discord
from discord.ext import commands
from services.permissions.paywall import get_user_capabilities
from services.storage.usage_store import UsageStore

class UsageCog(commands.Cog, name="Usage"):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self._usage_store = UsageStore()

    @commands.command(name="usage", aliases=["profile", "limits"])
    async def usage(self, ctx: commands.Context):
        """Check your current daily usage and limits."""
        caps = await get_user_capabilities(ctx.author)
        
        user_id_str = str(ctx.author.id)
        chat_usage = self._usage_store.get_usage(user_id_str, "chat")
        art_usage = self._usage_store.get_usage(user_id_str, "art")
        high_edit_usage = self._usage_store.get_usage(user_id_str, "high_edit")
        
        limits = caps["limits"]
        
        chat_limit = "∞" if caps["is_creator"] or limits["chat"] > 1000 else limits["chat"]
        art_limit = "∞" if caps["is_creator"] or limits["art"] > 1000 else limits["art"]
        high_edit_limit = "∞" if caps["is_creator"] or limits["high_edit"] > 1000 else limits["high_edit"]

        lines = [
            f"📊 **Usage Profile: {ctx.author.display_name}**",
            f"💬 Chat Usage: {chat_usage} / {chat_limit}",
            f"🎨 Art Usage: {art_usage} / {art_limit}",
            f"🪄 High-Level Edits: {high_edit_usage} / {high_edit_limit}"
        ]
        
        features = sorted(list(caps["features"]))
        if features:
            lines.append(f"🔓 **Unlocked Features**: {', '.join(features).replace('_', ' ').title()}")
        
        edit_lvls = sorted(list(caps["edit_levels"]))
        if edit_lvls:
            lines.append(f"🖼️ **Edit Levels**: {min(edit_lvls)} - {max(edit_lvls)}")

        await ctx.reply("\n".join(lines))

async def setup(bot: commands.Bot):
    await bot.add_cog(UsageCog(bot))
