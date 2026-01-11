from typing import TYPE_CHECKING, Optional

import discord
from discord.ui import Button, View
from discord.ext import commands

from .models import ButtonConfig, RRMConfig

if TYPE_CHECKING:
    from .core import ReactRole


class RoleButton(Button["RoleView"]):
    def __init__(self, bot: commands.Bot, config: ButtonConfig):
        self.bot = bot
        # Pop keys we don't need for the button itself but were in config
        # We work on a copy usually, but here we modify the passed dict in init in original code?
        # Let's just extract what we need.
        self._role_id: int = config["role"]
        
        # Prepare kwargs for Button
        style = discord.ButtonStyle(int(config["style"]))
        custom_id = config["custom_id"]
        label = config["label"]
        emoji = config["emoji"]

        super().__init__(
            style=style,
            label=label,
            custom_id=custom_id,
            emoji=emoji,
            row=None
        )

    @property
    def guild(self):
        return self.view.guild

    @property
    def role(self):
        if self.guild:
            return self.guild.get_role(self._role_id)
        return None

    async def callback(self, inter: discord.Interaction):
        # Defer to avoid "interaction failed" if processing is slow, though usually fast.
        # Ephemeral check.
        
        member = inter.user
        role = self.role
        
        if not role:
            await inter.response.send_message("Role no longer exists.", ephemeral=True)
            # Optional: Disable button?
            return

        if isinstance(member, discord.Member):
            if member.get_role(self._role_id):
                try:
                    await member.remove_roles(role, reason="Reaction Role")
                    await inter.response.send_message(
                        f"❌ **{role.name}** has been removed from you.", ephemeral=True
                    )
                except discord.Forbidden:
                    await inter.response.send_message(
                        f"I cannot remove role **{role.name}**. Check my permissions.", ephemeral=True
                    )
            else:
                try:
                    await member.add_roles(role, reason="Reaction Role")
                    await inter.response.send_message(
                        f"✅ **{role.name}** has been added to you.", ephemeral=True
                    )
                except discord.Forbidden:
                    await inter.response.send_message(
                        f"I cannot add role **{role.name}**. Check my permissions.", ephemeral=True
                    )
        else:
             await inter.response.send_message("You are not a member of this guild?", ephemeral=True)


class RoleView(View):
    def __init__(self, bot: commands.Bot, config: RRMConfig):
        super().__init__(timeout=None)
        self.bot = bot
        self._guild_id: int = config["guild"]
        self._channel_id: int = config["channel"]
        self._message_id: int = config["message"]
        self.resolve_config(config)

    def resolve_config(self, config: RRMConfig):
        for button_conf in config["buttons"]:
            self.add_item(RoleButton(self.bot, button_conf))

    @property
    def guild(self):
        return self.bot.get_guild(self._guild_id)

    @property
    def channel(self):
        if self.guild:
            return self.guild.get_channel(self._channel_id)
        return None
