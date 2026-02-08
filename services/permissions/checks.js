const { PermissionsBitField } = require('discord.js');

async function isServerModOrAdmin(client, interaction) {
    // Check if the user is the bot owner
    if (await isOwner(client, interaction)) {
        return true;
    }

    // Check if we're in a guild context
    if (!interaction.guild) {
        return false;
    }
    
    // Check for server owner or administrator permission
    if (interaction.member.permissions.has(PermissionsBitField.Flags.Administrator) || interaction.user.id === interaction.guild.ownerId) {
        return true;
    }

    // Check for a "Mod" or "Admin" role (case-insensitive)
    const modRoles = interaction.member.roles.cache.filter(role => 
        ["mod", "admin"].includes(role.name.toLowerCase())
    );
    return modRoles.size > 0;
}

async function isOwner(client, interaction) {
    const app = await client.application.fetch();
    if (app.owner.tag) {
        // Owner is a User
        return app.owner.id === interaction.user.id;
    } else if (app.owner.members) {
        // Owner is a Team
        return app.owner.members.has(interaction.user.id);
    }
    return false;
}

module.exports = {
    isServerModOrAdmin,
    isOwner
};
