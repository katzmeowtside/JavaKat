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
from services.permissions.paywall import check_paywall, record_usage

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

        # Paywall Check: Usage quota
        allowed, reason = await check_paywall(ctx, "art")
        if not allowed:
            await ctx.reply(f"🛑 {reason}")
            return
            
        # Paywall Check: Detailed prompts
        if len(prompt.strip()) > 400:
            allowed, reason = await check_paywall(ctx, "detailed_prompts")
            if not allowed:
                await ctx.reply(f"🛑 {reason} (Prompt too long for free tier)")
                return

        async with ctx.typing():
            try:
                img_file = await generate_image_file_service(_openai_client, self.image_lock, KATBOT_IMAGE_EDIT_MODEL, prompt.strip())
                record_usage(ctx.author.id, "art")
                await ctx.reply(f"**Prompt:** {prompt.strip()}", file=img_file)
            except Exception as e:
                await ctx.reply(f"❌ Art generation failed: `{type(e).__name__}: {e}`")

    @art_group.command(name="batch")
    async def art_batch(self, ctx: commands.Context, count: int, *, prompt: str):
        """Generates multiple images at once. Max 4. (Requires s̷c̷r̷a̷p̷y̷a̷r̷d̷ 🛠️)"""
        # Feature check
        allowed, reason = await check_paywall(ctx, "creator_features")
        if not allowed:
            await ctx.reply(f"🛑 {reason}")
            return

        if count < 1 or count > 4:
            await ctx.reply("Batch count must be between 1 and 4.")
            return

        # Quota check (check if they have enough left for the whole batch)
        for _ in range(count):
            allowed, reason = await check_paywall(ctx, "art")
            if not allowed:
                await ctx.reply(f"🛑 Not enough daily quota for a batch of {count}. {reason}")
                return

        await ctx.reply(f"🎨 Starting batch generation of {count} images...")
        
        for i in range(count):
            async with ctx.typing():
                try:
                    img_file = await generate_image_file_service(_openai_client, self.image_lock, KATBOT_IMAGE_EDIT_MODEL, prompt.strip())
                    record_usage(ctx.author.id, "art")
                    await ctx.reply(f"**Batch {i+1}/{count}:** {prompt.strip()}", file=img_file)
                except Exception as e:
                    await ctx.reply(f"❌ Batch item {i+1} failed: `{type(e).__name__}: {e}`")

    @art_group.command(name="edit")
    async def art_edit(self, ctx: commands.Context, level: int = 1, *, prompt: str = None):
        """Edits an attached image. Usage: !k art edit [level 1-10] <prompt>"""
        if _openai_client is None:
            await ctx.reply("The OpenAI API key is missing. This command is disabled.")
            return
            
        if not prompt or not prompt.strip():
            await ctx.reply("You need to provide a prompt to edit the image.")
            return

        # Paywall Check: Usage and Level
        allowed, reason = await check_paywall(ctx, "art_edit", edit_level=level)
        if not allowed:
            await ctx.reply(f"🛑 {reason}")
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

                # Prompt modification based on level if you want to actually use it
                # For now we just use it for gating.
                final_prompt = prompt.strip()
                if level > 5:
                    final_prompt += " --high-detail --precision"

                with tempfile.NamedTemporaryFile(delete=True, suffix=suffix) as tmp:
                    tmp.write(image_bytes)
                    tmp.flush()

                    with open(tmp.name, "rb") as f:
                        result = await _openai_client.images.edit(
                            model=KATBOT_IMAGE_EDIT_MODEL,
                            image=f,
                            prompt=final_prompt,
                            n=1,
                            size="1024x1024", 
                        )
                
                # The API returns b64_json, so we decode it
                if result.data[0].b64_json:
                    out_bytes = base64.b64decode(result.data[0].b64_json)
                    output_file = discord.File(BytesIO(out_bytes), filename="art_edit.png")
                    # Usage recording
                    record_usage(ctx.author.id, "art")
                    if level in range(7, 11):
                        record_usage(ctx.author.id, "high_edit")
                    await ctx.reply(f"**Edit Level {level}:** {prompt.strip()}", file=output_file)
                else:
                    # Fallback
                    record_usage(ctx.author.id, "art")
                    if level in range(7, 11):
                        record_usage(ctx.author.id, "high_edit")
                    await ctx.reply(f"**Edit Level {level} complete:**\n" + result.data[0].url)

            except Exception as e:
                await ctx.reply(f"❌ Art edit failed: `{type(e).__name__}: {e}`")

async def setup(bot: commands.Bot):
    await bot.add_cog(ArtCog(bot))