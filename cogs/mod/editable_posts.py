import discord
from discord.ext import commands
from typing import Optional

from services.storage.json_store import JsonStore
from services.permissions.checks import is_server_mod_or_admin

class EditablePosts(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.store = JsonStore("editable_posts.json")

    def _get_post_data(self, message_id: int) -> Optional[dict]:
        data = self.store.get(str(message_id))
        return data if data and data.get("editable") else None

    @commands.group(name="ep", invoke_without_command=True)
    @commands.check(is_server_mod_or_admin)
    async def ep(self, ctx: commands.Context):
        """Commands for creating and managing editable bot messages."""
        await ctx.send_help(ctx.command)

    @ep.command(name="create")
    @commands.check(is_server_mod_or_admin)
    async def create(self, ctx: commands.Context, *, content: str):
        """Creates a new editable text post in the current channel."""
        try:
            msg = await ctx.channel.send(content)
            self.store.set(str(msg.id), {"channel_id": ctx.channel.id, "editable": True, "type": "text"})
            await ctx.send(f"✅ Editable post created: {msg.jump_url}", delete_after=5)
        except Exception as e:
            await ctx.send(f"❌ Failed to create post: {e}")

    @ep.command(name="edit")
    @commands.check(is_server_mod_or_admin)
    async def edit(self, ctx: commands.Context, message_id: str, *, new_content: str):
        """Edits an existing editable post."""
        # Clean ID if it's a link
        if "/" in message_id:
            message_id = message_id.split("/")[-1]
        
        data = self._get_post_data(int(message_id))
        if not data:
            await ctx.send("❌ This message is not registered as editable or does not exist.")
            return

        channel = self.bot.get_channel(data["channel_id"])
        if not channel:
            await ctx.send("❌ Channel not found.")
            return

        try:
            msg = await channel.fetch_message(int(message_id))
            await msg.edit(content=new_content)
            await ctx.send("✅ Post updated.")
        except Exception as e:
            await ctx.send(f"❌ Failed to edit post: {e}")

async def setup(bot: commands.Bot):
    # This cog is loaded by the main moderation.py
    pass
