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

    async def _send_log(self, guild_id: int, embed: discord.Embed):
        guild_config = self.config_store.get(str(guild_id))
        if not guild_config or "logging_channel" not in guild_config:
            return

        log_channel_id = guild_config["logging_channel"]
        log_channel = self.bot.get_channel(log_channel_id)

        if log_channel:
            try:
                await log_channel.send(embed=embed)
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

        embed = discord.Embed(
            title="Message Deleted",
            color=discord.Color.orange(),
            timestamp=datetime.utcnow()
        )
        embed.add_field(name="Author", value=f"{message.author.mention} (`{message.author.id}`)", inline=True)
        embed.add_field(name="Channel", value=message.channel.mention, inline=True)
        embed.add_field(name="Content", value=f"```\n{message.content}\n```" if message.content else "_No text content_", inline=False)
        embed.set_footer(text=f"Message ID: {message.id}")
        
        await self._send_log(message.guild.id, embed)

    @commands.Cog.listener()
    async def on_message_edit(self, before: discord.Message, after: discord.Message):
        if before.author.bot or not before.guild or before.content == after.content:
            return

        embed = discord.Embed(
            title="Message Edited",
            description=f"[Jump to Message]({after.jump_url})",
            color=discord.Color.blue(),
            timestamp=datetime.utcnow()
        )
        embed.add_field(name="Author", value=f"{after.author.mention} (`{after.author.id}`)", inline=True)
        embed.add_field(name="Channel", value=after.channel.mention, inline=True)
        embed.add_field(name="Before", value=f"```\n{before.content}\n```" if before.content else "_No text content_", inline=False)
        embed.add_field(name="After", value=f"```\n{after.content}\n```" if after.content else "_No text content_", inline=False)
        embed.set_footer(text=f"Message ID: {after.id}")
        
        await self._send_log(after.guild.id, embed)

    @commands.Cog.listener()
    async def on_member_join(self, member: discord.Member):
        embed = discord.Embed(
            title="Member Joined",
            description=f"{member.mention} (`{member.id}`)",
            color=discord.Color.green(),
            timestamp=datetime.utcnow()
        )
        embed.set_thumbnail(url=member.display_avatar.url)
        embed.set_footer(text=f"User Joined")
        
        await self._send_log(member.guild.id, embed)

    @commands.Cog.listener()
    async def on_member_remove(self, member: discord.Member):
        embed = discord.Embed(
            title="Member Left",
            description=f"{member.mention} (`{member.id}`)",
            color=discord.Color.red(),
            timestamp=datetime.utcnow()
        )
        embed.set_thumbnail(url=member.display_avatar.url)
        embed.set_footer(text=f"User Left")
        
        await self._send_log(member.guild.id, embed)

    @commands.Cog.listener()
    async def on_member_ban(self, guild: discord.Guild, user: discord.User):
        embed = discord.Embed(
            title="Member Banned",
            description=f"{user.mention} (`{user.id}`)",
            color=0x000000,
            timestamp=datetime.utcnow()
        )
        embed.set_thumbnail(url=user.display_avatar.url)
        embed.set_footer(text=f"User Banned")

        await self._send_log(guild.id, embed)

    @commands.Cog.listener()
    async def on_member_unban(self, guild: discord.Guild, user: discord.User):
        embed = discord.Embed(
            title="Member Unbanned",
            description=f"{user.mention} (`{user.id}`)",
            color=0xFFFFFF,
            timestamp=datetime.utcnow()
        )
        embed.set_thumbnail(url=user.display_avatar.url)
        embed.set_footer(text=f"User Unbanned")

        await self._send_log(guild.id, embed)


async def setup(bot: commands.Bot):
    await bot.add_cog(Logging(bot))