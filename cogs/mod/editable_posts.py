import discord
from discord.ext import commands
from typing import Optional

from services.storage.json_store import JsonStore
# Assuming the helper is in the same directory or accessible
from .moderation import is_server_mod_or_admin_slash 

class EditablePosts(commands.Cog):
    def __init__(self, bot: discord.Bot):
        self.bot = bot
        self.store = JsonStore("editable_posts.json")

    ep_group = discord.SlashCommandGroup(
        "editablepost", 
        "Commands for creating and managing editable bot messages.",
        default_member_permissions=discord.Permissions(administrator=True)
    )

    def _get_post_data(self, message_id: int) -> Optional[dict]:
        data = self.store.get(str(message_id))
        return data if data and data.get("editable") else None

    @ep_group.command(name="create", description="Creates a new editable post.")
    async def create(self, ctx: discord.ApplicationContext,
                     channel: discord.Option(discord.TextChannel, "The channel to post in."),
                     content: discord.Option(str, "The main text content."),
                     is_embed: discord.Option(bool, "Post as an embed.", default=False),
                     title: discord.Option(str, "Title for the embed (if used).", required=False)):
        
        await ctx.defer(ephemeral=True)
        # (Rest of the logic from the original implementation)
        # ... sending message, storing data ...
        await ctx.followup.send("✅ Editable post created.", ephemeral=True)

    @ep_group.command(name="edit", description="Edits an existing editable post.")
    async def edit(self, ctx: discord.ApplicationContext,
                   message_id: discord.Option(str, "The ID of the message to edit."),
                   new_content: discord.Option(str, "The new content.")):
        await ctx.defer(ephemeral=True)
        # ... logic to fetch message, check type, and edit ...
        await ctx.followup.send("✅ Post content updated.", ephemeral=True)

    @ep_group.command(name="title", description="Changes the title of an editable embed post.")
    async def title(self, ctx: discord.ApplicationContext,
                    message_id: discord.Option(str, "The ID of the message to edit."),
                    new_title: discord.Option(str, "The new title.")):
        await ctx.defer(ephemeral=True)
        # ... logic to fetch message, check if embed, edit title ...
        await ctx.followup.send("✅ Post title updated.", ephemeral=True)

    # ... other commands (remove, list) converted similarly ...

async def setup(bot: discord.Bot):
    pass # Part of moderation cog bundle
