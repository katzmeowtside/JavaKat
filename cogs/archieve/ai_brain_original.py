import os
import json
import asyncio
import random
import re
import base64
import io
from pathlib import Path
from collections import defaultdict, deque

import discord
from discord.ext import commands

from services.OpenAI.client import _openai_client as openai_client_instance
from services.ai.system_prompt import get_system_prompt
from services.ai.engine import get_creator_id, get_text_model, get_temperature, get_max_completion_tokens, get_max_turns
from services.ai.memory_store import MemoryStore
from services.ai.prompt_builder import convo_key, strip_bot_mentions, pick_meow, build_user_content
from services.discord_utils import send_large_message_service
