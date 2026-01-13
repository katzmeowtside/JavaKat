import random
from discord.ext import commands
from services.permissions.paywall import check_paywall

class Witchcraft(commands.Cog):
    def __init__(self, bot):
        self.bot = bot

    async def cog_check(self, ctx: commands.Context):
        # All commands in this cog require the witch capability
        allowed, reason = await check_paywall(ctx, "personality_flavor")
        if not allowed:
            await ctx.reply(f"🛑 {reason}")
            return False
        return True

    @commands.command()
    async def witchcraft(self, ctx):
        await ctx.send(
            "🜂 **Witchcraft Mode**\n"
            "Divination, reflection, and symbolic tools.\n"
            "Commands: `!ktarot`, `!kyesno`, `!ksigil`, `!kground`\n"
            "No prophecy. No authority. You keep agency."
        )

    @commands.command()
    async def tarot(self, ctx, *, question: str = None):
        # ... (original logic)
        card = random.choice(TAROT_CARDS)
        orientation = random.choice(["upright", "reversed"])
        response = f"🜂 **Tarot pull:** {card} ({orientation})\n"
        if question:
            response += f"**Question:** {question}\n"
        response += "Sit with the symbolism. What stands out immediately?"
        await ctx.send(response)


    @commands.command()
    async def yesno(self, ctx, *, question: str = None):
        # ... (original logic)
        answer = random.choice(YES_NO_ORACLE)
        response = "🜂 **Yes / No Oracle**\n"
        if question:
            response += f"**Question:** {question}\n"
        response += f"**Answer:** {answer}"
        await ctx.send(response)

    @commands.command()
    async def sigil(self, ctx, *, intent: str = None):
        # ... (original logic)
        action = random.choice(SIGIL_ACTIONS)
        response = "🜂 **Sigil Prompt**\n"
        if intent:
            response += f"**Intent:** {intent}\n"
        response += (
            f"**Focus:** {action}\n"
            "Write the intent without vowels, combine the remaining letters,\n"
            "simplify into a symbol, then release attachment to outcome."
        )
        await ctx.send(response)

    @commands.command()
    async def ground(self, ctx):
        exercise = random.choice(GROUNDING_EXERCISES)
        await ctx.send(f"🜂 **Grounding:** {exercise}")

async def setup(bot):
    await bot.add_cog(Witchcraft(bot))