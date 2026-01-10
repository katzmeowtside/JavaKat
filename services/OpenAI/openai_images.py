import os
import base64
import io
import asyncio

import discord
from openai import AsyncOpenAI


async def generate_image_file_service(
    openai_client: AsyncOpenAI,
    io_lock: asyncio.Lock,
    image_model: str,
    prompt: str
) -> discord.File:
    async with io_lock:
        result = await openai_client.images.generate(
            model=image_model,
            prompt=prompt,
            size="1024x1024"
        )

    image_base64 = result.data[0].b64_json
    image_bytes = base64.b64decode(image_base64)

    return discord.File(
        fp=io.BytesIO(image_bytes),
        filename="katbot.png"
    )
