import discord
from discord.ext import commands
from services.storage.json_store import JsonStore
from datetime import datetime
from typing import Optional

class Logging(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.config_store = JsonStore("server_configs.json")
        print("✅ Logging cog loaded.")

    async def _send_log(self, guild_id: int, message: str):
        guild_config = self.config_store.get(str(guild_id))
        if not guild_config or "logging_channel" not in guild_config:
            return

        log_channel_id = guild_config["logging_channel"]
        log_channel = self.bot.get_channel(log_channel_id)

        if log_channel:
            try:
                await log_channel.send(message)
            except (discord.Forbidden, discord.HTTPException) as e:
                print(f"Error sending log to channel {log_channel_id}: {e}")

    @commands.command(name="setlogchannel")
    @commands.has_permissions(administrator=True)
    async def set_log_channel(self, ctx: commands.Context, channel: Optional[discord.TextChannel]):
        """Sets the channel where server logs will be sent.
        If no channel is specified, the current channel will be used.
        """
        target_channel = channel or ctx.channel

        guild_id_str = str(ctx.guild.id)
        guild_config = self.config_store.get(guild_id_str, {})
        guild_config["logging_channel"] = target_channel.id
        self.config_store.set(guild_id_str, guild_config)
        await ctx.send(f"✅ Logging channel has been set to {target_channel.mention}.")

    # --- Event Listeners ---

    @commands.Cog.listener()
    async def on_message_delete(self, message: discord.Message):
        if message.author.bot or not message.guild:
            return

        log_msg = (
            f"🗑️ **Message Deleted**\n"
            f"**Author**: {message.author.mention} (`{message.author.id}`)\n"
            f"**Channel**: {message.channel.mention}\n"
            f"**Content**: {f'```\\n{message.content}\\n```' if message.content else '_No text content_'}\n"
            f"**ID**: {message.id}"
        )
        
        await self._send_log(message.guild.id, log_msg)

    @commands.Cog.listener()
    async def on_message_edit(self, before: discord.Message, after: discord.Message):
        if before.author.bot or not before.guild or before.content == after.content:
            return

        log_msg = (
            f"📝 **Message Edited**\n"
            f"**Author**: {after.author.mention} (`{after.author.id}`)\n"
            f"**Channel**: {after.channel.mention}\n"
            f"**Before**: {f'```\\n{before.content}\\n```' if before.content else '_No text content_'}\n"
            f"**After**: {f'```\\n{after.content}\\n```' if after.content else '_No text content_'}\n"
            f"**Link**: {after.jump_url}\n"
            f"**ID**: {after.id}"
        )
        
        await self._send_log(after.guild.id, log_msg)

    @commands.Cog.listener()
    async def on_member_join(self, member: discord.Member):
        log_msg = f"📥 **Member Joined**: {member.mention} (`{member.id}`)"
        await self._send_log(member.guild.id, log_msg)

    @commands.Cog.listener()
    async def on_member_remove(self, member: discord.Member):
        log_msg = f"📤 **Member Left**: {member.mention} (`{member.id}`)"
        await self._send_log(member.guild.id, log_msg)

    @commands.Cog.listener()
    async def on_member_ban(self, guild: discord.Guild, user: discord.User):
        log_msg = f"🔨 **Member Banned**: {user.mention} (`{user.id}`)"
        await self._send_log(guild.id, log_msg)

    @commands.Cog.listener()
    async def on_member_unban(self, guild: discord.Guild, user: discord.User):
        log_msg = f"🔓 **Member Unbanned**: {user.mention} (`{user.id}`)"
        await self._send_log(guild.id, log_msg)


async def setup(bot: commands.Bot):
    await bot.add_cog(Logging(bot))