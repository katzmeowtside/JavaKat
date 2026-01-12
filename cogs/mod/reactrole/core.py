import discord
from discord.ext import commands
from typing import Optional, Dict

from services.storage.json_store import JsonStore
from .models import ButtonConfig, RRMConfig
from .views import RoleView
from services.permissions.checks import is_server_mod_or_admin

class ReactRole(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.store = JsonStore("react_role.json")

    @commands.group(name="rr", invoke_without_command=True)
    @commands.check(is_server_mod_or_admin)
    async def rr(self, ctx: commands.Context):
        """Commands for managing reaction role messages."""
        await ctx.send_help(ctx.command)

    @rr.command(name="add")
    @commands.check(is_server_mod_or_admin)
    async def rr_add(self, ctx: commands.Context, message_id: str, role: discord.Role, custom_id: str, label: str, emoji: str = None, style: int = 2):
        """Add a react role button to a message. Usage: !k rr add <msg_id> <role> <custom_id> "Label" [emoji] [style]"""
        # Handle message link
        if "/" in message_id:
            message_id = message_id.split("/")[-1]

        # Fetch message to ensure it exists and we can edit it
        try:
            msg = await ctx.channel.fetch_message(int(message_id))
        except discord.NotFound:
            await ctx.send("❌ Message not found in this channel.")
            return
        except ValueError:
            await ctx.send("❌ Invalid message ID.")
            return

        if msg.author != ctx.bot.user:
            await ctx.send("❌ I can only add buttons to my own messages.")
            return

        # Prepare config
        config_key = str(message_id)
        current_config: RRMConfig = self.store.get(config_key)
        
        if not current_config:
            current_config = {
                "guild": ctx.guild.id,
                "channel": ctx.channel.id,
                "message": int(message_id),
                "buttons": []
            }
        
        new_button: ButtonConfig = {
            "role": role.id,
            "custom_id": custom_id,
            "label": label,
            "emoji": emoji,
            "style": style,
            "message": int(message_id),
            "guild": ctx.guild.id,
            "channel": ctx.channel.id
        }
        
        # Check for duplicates
        if any(b["custom_id"] == custom_id for b in current_config["buttons"]):
            await ctx.send(f"❌ A button with ID '{custom_id}' already exists on this message.")
            return

        current_config["buttons"].append(new_button)
        self.store.set(config_key, current_config)

        # Update View
        view = RoleView(self.bot, current_config)
        await msg.edit(view=view)
        await ctx.send(f"✅ Added button for {role.name} to message.")

    @rr.command(name="remove")
    @commands.check(is_server_mod_or_admin)
    async def rr_remove(self, ctx: commands.Context, message_id: str, custom_id: str):
        """Remove a button from a reactrole message."""
        if "/" in message_id:
            message_id = message_id.split("/")[-1]

        config_key = str(message_id)
        current_config: RRMConfig = self.store.get(config_key)
        
        if not current_config:
            await ctx.send("❌ No react role config found for this message.")
            return

        # Filter out the button
        original_count = len(current_config["buttons"])
        current_config["buttons"] = [b for b in current_config["buttons"] if b["custom_id"] != custom_id]
        
        if len(current_config["buttons"]) == original_count:
            await ctx.send(f"❌ Button with ID '{custom_id}' not found.")
            return

        self.store.set(config_key, current_config)
        
        # Update View
        try:
            msg = await ctx.channel.fetch_message(int(message_id))
            view = RoleView(self.bot, current_config)
            await msg.edit(view=view)
            await ctx.send(f"✅ Removed button '{custom_id}'.")
        except discord.NotFound:
            await ctx.send("✅ Removed from config, but message was not found (maybe deleted?).")

async def setup(bot: commands.Bot):
    pass