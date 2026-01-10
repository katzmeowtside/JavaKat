import discord

def is_server_mod_or_admin(member: discord.Member, bot_owner_id: int) -> bool:
    # Bot owner always allowed
    if bot_owner_id and member.id == bot_owner_id:
        return True

    perms = member.guild_permissions
    if perms.administrator or perms.manage_messages:
        return True

    # Role name fallback (because servers love chaos)
    role_names = {r.name.lower() for r in member.roles}
    keywords = ("admin", "mod", "moderator", "staff")
    return any(k in rn for rn in role_names for k in keywords)
