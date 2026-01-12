import os
import base64
import tempfile
from io import BytesIO
from typing import Tuple, Optional
import asyncio

import discord
from discord.ext import commands

from services.OpenAI.client import get_openai_client, get_katbot_image_edit_model
from services.OpenAI.openai_images import generate_image_file_service

_openai_client = get_openai_client()
KATBOT_IMAGE_EDIT_MODEL = get_katbot_image_edit_model()

class ArtCog(commands.Cog, name="Art"):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.image_lock = asyncio.Lock()

    @commands.group(name="art", invoke_without_command=True)
    async def art_group(self, ctx: commands.Context, *, prompt: str = None):
        """Commands for generating and editing images. Usage: !k art <prompt> or !k art generate <prompt>"""
        if prompt:
            await self.art_generate(ctx, prompt=prompt)
        else:
            await ctx.send_help(ctx.command)

    @art_group.command(name="generate")
    async def art_generate(self, ctx: commands.Context, *, prompt: str):
        """Generates an image based on the provided prompt."""
        if not prompt or not prompt.strip():
            await ctx.reply("You need to provide a prompt to generate an image.")
            return

        async with ctx.typing():
            try:
                img_file = await generate_image_file_service(_openai_client, self.image_lock, KATBOT_IMAGE_EDIT_MODEL, prompt.strip())
                await ctx.reply(f"**Prompt:** {prompt.strip()}", file=img_file)
            except Exception as e:
                await ctx.reply(f"❌ Art generation failed: `{type(e).__name__}: {e}`")

    @art_group.command(name="edit")
    async def art_edit(self, ctx: commands.Context, *, prompt: str):
        """Edits an attached image based on the prompt. Attach an image to your message!"""
        if _openai_client is None:
            await ctx.reply("The OpenAI API key is missing. This command is disabled.")
            return
            
        if not prompt or not prompt.strip():
            await ctx.reply("You need to provide a prompt to edit the image.")
            return

        if not ctx.message.attachments:
            await ctx.reply("You need to attach an image to edit!")
            return

        image = ctx.message.attachments[0]

        async with ctx.typing():
            try:
                image_bytes = await image.read()
                
                # Determine file extension
                suffix = ".png"
                if image.filename:
                    lower = image.filename.lower()
                    if lower.endswith((".jpg", ".jpeg")):
                        suffix = ".jpg"
                    elif lower.endswith(".webp"):
                        suffix = ".webp"

                with tempfile.NamedTemporaryFile(delete=True, suffix=suffix) as tmp:
                    tmp.write(image_bytes)
                    tmp.flush()

                    with open(tmp.name, "rb") as f:
                        result = await _openai_client.images.edit(
                            model=KATBOT_IMAGE_EDIT_MODEL,
                            image=f,
                            prompt=prompt.strip(),
                            n=1,
                            size="1024x1024", # Specify a valid size
                        )
                
                # The API returns b64_json, so we decode it
                if result.data[0].b64_json:
                    out_bytes = base64.b64decode(result.data[0].b64_json)
                    output_file = discord.File(BytesIO(out_bytes), filename="art_edit.png")
                    await ctx.reply(f"**Edit Prompt:** {prompt.strip()}", file=output_file)
                else:
                    # Fallback in case the API returns a URL
                    await ctx.reply("Image edit complete, but could not retrieve image data directly. Here is the URL instead:\n" + result.data[0].url)

            except Exception as e:
                await ctx.reply(f"❌ Art edit failed: `{type(e).__name__}: {e}`")

async def setup(bot: commands.Bot):
    await bot.add_cog(ArtCog(bot))