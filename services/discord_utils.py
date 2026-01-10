import discord

async def send_large_message_service(message: discord.Message, text: str):
    if len(text) <= 2000:
        await message.reply(text, mention_author=False)
    else:
        for i in range(0, len(text), 1900):
            await message.channel.send(text[i:i + 1900])
