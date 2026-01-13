import discord
from discord.ext import commands
from services.storage.json_store import JsonStore
from typing import Optional

class Welcome(commands.Cog):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.config_store = JsonStore("server_configs.json")
        print("✅ Welcome cog loaded.")

    @commands.Cog.listener()
    async def on_member_join(self, member: discord.Member):
        guild_id_str = str(member.guild.id)
        guild_config = self.config_store.get(guild_id_str)
        
        if not guild_config or "welcome_channel" not in guild_config:
            return

        welcome_channel_id = guild_config["welcome_channel"]
        welcome_channel = member.guild.get_channel(welcome_channel_id)

        if welcome_channel:
            welcome_msg = guild_config.get("welcome_message", "Welcome to the server, {member.mention}!")
            try:
                # Format the message with member. 
                # Using safe formatting or f-string equivalent manual replacement if needed, 
                # but str.format is standard. 
                # Caution: user input format strings can be risky if not careful, 
                # but here we only expose 'member'.
                formatted_msg = welcome_msg.replace("{member.mention}", member.mention) \
                                           .replace("{member.name}", member.name) \
                                           .replace("{member.id}", str(member.id)) \
                                           .replace("{server.name}", member.guild.name)
                
                await welcome_channel.send(formatted_msg)
            except (discord.Forbidden, discord.HTTPException) as e:
                print(f"Error sending welcome to channel {welcome_channel_id}: {e}")
            except Exception as e:
                print(f"Error formatting welcome message: {e}")
                # Fallback
                await welcome_channel.send(f"Welcome to the server, {member.mention}!")

    @commands.command(name="setwelcomechannel")
    @commands.has_permissions(administrator=True)
    async def set_welcome_channel(self, ctx: commands.Context, channel: Optional[discord.TextChannel]):
        """Sets the channel where welcome messages will be sent.
        If no channel is specified, the current channel will be used.
        """
        target_channel = channel or ctx.channel

        guild_id_str = str(ctx.guild.id)
        guild_config = self.config_store.get(guild_id_str, {})
        guild_config["welcome_channel"] = target_channel.id
        self.config_store.set(guild_id_str, guild_config)
        await ctx.send(f"✅ Welcome channel has been set to {target_channel.mention}.")

    @commands.command(name="setwelcomemessage")
    @commands.has_permissions(administrator=True)
    async def set_welcome_message(self, ctx: commands.Context, *, message: str):
        """Sets the welcome message.
        Available placeholders:
        {member.mention} - Mentions the user
        {member.name} - The user's name
        {member.id} - The user's ID
        {server.name} - The server's name
        
        Example: !setwelcomemessage Welcome {member.mention} to {server.name}!
        """
        guild_id_str = str(ctx.guild.id)
        guild_config = self.config_store.get(guild_id_str, {})
        guild_config["welcome_message"] = message
        self.config_store.set(guild_id_str, guild_config)
        
        # Preview
        preview = message.replace("{member.mention}", ctx.author.mention) \
                         .replace("{member.name}", ctx.author.name) \
                         .replace("{member.id}", str(ctx.author.id)) \
                         .replace("{server.name}", ctx.guild.name)
                         
        await ctx.send(f"✅ Welcome message updated.\n**Preview:**\n{preview}")

    @commands.command(name="welcometest")
    @commands.has_permissions(administrator=True)
    async def welcome_test(self, ctx: commands.Context):
        """Sends a test welcome message to the configured welcome channel."""
        guild_id_str = str(ctx.guild.id)
        guild_config = self.config_store.get(guild_id_str)

        if not guild_config or "welcome_channel" not in guild_config:
            await ctx.send("❌ Welcome channel is not set. Use `!k setwelcomechannel` first.")
            return

        welcome_channel_id = guild_config["welcome_channel"]
        welcome_channel = ctx.guild.get_channel(welcome_channel_id)

        if not welcome_channel:
            await ctx.send("❌ Configured welcome channel not found.")
            return

        welcome_msg = guild_config.get("welcome_message", "Welcome to the server, {member.mention}!")
        
        # Format for the test (using the command caller as the "new member")
        formatted_msg = welcome_msg.replace("{member.mention}", ctx.author.mention) \
                                   .replace("{member.name}", ctx.author.name) \
                                   .replace("{member.id}", str(ctx.author.id)) \
                                   .replace("{server.name}", ctx.guild.name)

        try:
            await welcome_channel.send(f"**[TEST MESSAGE]**\n{formatted_msg}")
            await ctx.send(f"✅ Test message sent to {welcome_channel.mention}.")
        except Exception as e:
            await ctx.send(f"⚠️ Failed to send test message: {e}")

async def setup(bot: commands.Bot):
    await bot.add_cog(Welcome(bot))