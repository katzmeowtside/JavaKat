import os
import base64
import tempfile
from io import BytesIO
from typing import Tuple, Optional

import discord
from discord.ext import commands

from services.OpenAI.client import get_openai_client, get_katbot_image_edit_model

_openai_client = get_openai_client()
KATBOT_IMAGE_EDIT_MODEL = get_katbot_image_edit_model()


import asyncio # Added for asyncio.Lock()
from services.OpenAI.openai_images import generate_image_file_service

_openai_client = get_openai_client()
KATBOT_IMAGE_EDIT_MODEL = get_katbot_image_edit_model()


class ArtCog(commands.Cog, name="Art"):
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.image_lock = asyncio.Lock() # New lock for image generation

    @commands.command(name="art", aliases=["kart"])
    async def art(self, ctx: commands.Context, *, prompt: str):
        """Generates an image based on the provided prompt."""
        if not prompt or not prompt.strip():
            await ctx.reply("Usage: `!kart <what you want to see>` 😈")
            return

        try:
            img = await generate_image_file_service(_openai_client, self.image_lock, KATBOT_IMAGE_EDIT_MODEL, prompt.strip())
            await ctx.reply(f"**Prompt:** {prompt.strip()}", file=img)
        except Exception as e:
            await ctx.reply(f"art crashed: `{type(e).__name__}: {e}` 💀")

    @commands.command(name="art_edit", aliases=["kart_edit"])
    async def art_edit(self, ctx: commands.Context, *, prompt: str):
        """Edits an attached or replied-to image based on the prompt."""
        await ctx.reply("Art edit received, gimme a sec to transform it 😼")

        if _openai_client is None:
            await ctx.reply("OPENAI_API_KEY missing.")
            return

        if not prompt or not prompt.strip():
            await ctx.reply("Usage: `!kart_edit <what to change>` (attach or reply to an image) 🙄")
            return

        img_bytes, filename = await self._get_image_bytes(ctx)
        if not img_bytes:
            await ctx.reply("Attach an image or reply to a message with an image.")
            return

        suffix = ".png"
        if filename:
            lower = filename.lower()
            if lower.endswith((".jpg", ".jpeg")):
                suffix = ".jpg"
            elif lower.endswith(".webp"):
                suffix = ".webp"
            elif lower.endswith(".png"):
                suffix = ".png"

        try:
            with tempfile.NamedTemporaryFile(delete=True, suffix=suffix) as tmp:
                tmp.write(img_bytes)
                tmp.flush()

                with open(tmp.name, "rb") as f:
                    result = await _openai_client.images.edit(
                        model=KATBOT_IMAGE_EDIT_MODEL,
                        image=f,
                        prompt=prompt.strip(),
                        n=1,
                        size="auto",
                    )

            out = base64.b64decode(result.data[0].b64_json)
            await ctx.reply(file=discord.File(BytesIO(out), "art_edit.png"))

        except Exception as e:
            await ctx.reply(f"art_edit crashed: `{type(e).__name__}: {e}` 💀")

    async def _get_image_bytes(self, ctx: commands.Context) -> Tuple[Optional[bytes], Optional[str]]:
        # 1) Attachment on the command message
        if ctx.message.attachments:
            att = ctx.message.attachments[0]
            if (att.content_type and att.content_type.startswith("image/")) or att.filename.lower().endswith(
                (".png", ".jpg", ".jpeg", ".webp")
            ):
                return await att.read(), att.filename

        # 2) Attachment on the replied-to message
        if ctx.message.reference:
            ref_msg = None

            # If Discord cached it, great
            if isinstance(ctx.message.reference.resolved, discord.Message):
                ref_msg = ctx.message.reference.resolved
            else:
                # If not cached, fetch it
                try:
                    ref_msg = await ctx.channel.fetch_message(ctx.message.reference.message_id)
                except Exception:
                    ref_msg = None

            if ref_msg and ref_msg.attachments:
                att = ref_msg.attachments[0]
                if (att.content_type and att.content_type.startswith("image/")) or att.filename.lower().endswith(
                    (".png", ".jpg", ".jpeg", ".webp")
                ):
                    return await att.read(), att.filename

        return None, None

async def setup(bot: commands.Bot):
    await bot.add_cog(ArtCog(bot))


    @commands.command(name="art_edit", aliases=["kart_edit"])
    async def art_edit(self, ctx: commands.Context, *, prompt: str):
        """Edits an attached or replied-to image based on the prompt."""
        await ctx.reply("Art edit received, gimme a sec to transform it 😼")

        if _openai_client is None:
            await ctx.reply("OPENAI_API_KEY missing.")
            return

        if not prompt or not prompt.strip():
            await ctx.reply("Usage: `!kart_edit <what to change>` (attach or reply to an image) 🙄")
            return

        img_bytes, filename = await self._get_image_bytes(ctx)
        if not img_bytes:
            await ctx.reply("Attach an image or reply to a message with an image.")
            return

        suffix = ".png"
        if filename:
            lower = filename.lower()
            if lower.endswith((".jpg", ".jpeg")):
                suffix = ".jpg"
            elif lower.endswith(".webp"):
                suffix = ".webp"
            elif lower.endswith(".png"):
                suffix = ".png"

        try:
            with tempfile.NamedTemporaryFile(delete=True, suffix=suffix) as tmp:
                tmp.write(img_bytes)
                tmp.flush()

                with open(tmp.name, "rb") as f:
                    result = await _openai_client.images.edit(
                        model=KATBOT_IMAGE_EDIT_MODEL,
                        image=f,
                        prompt=prompt.strip(),
                        n=1,
                        size="auto",
                    )

            out = base64.b64decode(result.data[0].b64_json)
            await ctx.reply(file=discord.File(BytesIO(out), "art_edit.png"))

        except Exception as e:
            await ctx.reply(f"art_edit crashed: `{type(e).__name__}: {e}` 💀")

    async def _get_image_bytes(self, ctx: commands.Context) -> Tuple[Optional[bytes], Optional[str]]:
        # 1) Attachment on the command message
        if ctx.message.attachments:
            att = ctx.message.attachments[0]
            if (att.content_type and att.content_type.startswith("image/")) or att.filename.lower().endswith(
                (".png", ".jpg", ".jpeg", ".webp")
            ):
                return await att.read(), att.filename

        # 2) Attachment on the replied-to message
        if ctx.message.reference:
            ref_msg = None

            # If Discord cached it, great
            if isinstance(ctx.message.reference.resolved, discord.Message):
                ref_msg = ctx.message.reference.resolved
            else:
                # If not cached, fetch it
                try:
                    ref_msg = await ctx.channel.fetch_message(ctx.message.reference.message_id)
                except Exception:
                    ref_msg = None

            if ref_msg and ref_msg.attachments:
                att = ref_msg.attachments[0]
                if (att.content_type and att.content_type.startswith("image/")) or att.filename.lower().endswith(
                    (".png", ".jpg", ".jpeg", ".webp")
                ):
                    return await att.read(), att.filename

        return None, None

async def setup(bot: commands.Bot):
    await bot.add_cog(ArtCog(bot))
