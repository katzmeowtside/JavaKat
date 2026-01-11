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

    art_group = discord.SlashCommandGroup("art", "Commands for generating and editing images.")

    @art_group.command(name="generate", description="Generates an image based on the provided prompt.")
    async def art_generate(self, ctx: discord.ApplicationContext, 
                      prompt: discord.Option(str, "A creative description of the image you want to generate.")):
        """Generates an image based on the provided prompt."""
        if not prompt or not prompt.strip():
            await ctx.respond("You need to provide a prompt to generate an image.", ephemeral=True)
            return

        # Acknowledge the command immediately
        await ctx.defer()

        try:
            img_file = await generate_image_file_service(_openai_client, self.image_lock, KATBOT_IMAGE_EDIT_MODEL, prompt.strip())
            # Use followup.send for responses after defer()
            await ctx.followup.send(f"**Prompt:** {prompt.strip()}", file=img_file)
        except Exception as e:
            await ctx.followup.send(f"❌ Art generation failed: `{type(e).__name__}: {e}`")

    @art_group.command(name="edit", description="Edits an image based on a prompt.")
    async def art_edit(self, ctx: discord.ApplicationContext,
                   image: discord.Option(discord.Attachment, "The image to edit."),
                   prompt: discord.Option(str, "A description of the edits to make.")):
        """Edits an attached image based on the prompt."""
        if _openai_client is None:
            await ctx.respond("The OpenAI API key is missing. This command is disabled.", ephemeral=True)
            return
            
        if not prompt or not prompt.strip():
            await ctx.respond("You need to provide a prompt to edit the image.", ephemeral=True)
            return

        await ctx.defer()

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
                await ctx.followup.send(f"**Edit Prompt:** {prompt.strip()}", file=output_file)
            else:
                # Fallback in case the API returns a URL
                await ctx.followup.send("Image edit complete, but could not retrieve image data directly. Here is the URL instead:\n" + result.data[0].url)

        except Exception as e:
            await ctx.followup.send(f"❌ Art edit failed: `{type(e).__name__}: {e}`")

async def setup(bot: commands.Bot):
    await bot.add_cog(ArtCog(bot))