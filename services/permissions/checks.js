const { PermissionsBitField } = require('discord.js');

async function isServerModOrAdmin(client, interaction) {
    // Check if we're in a guild context
    if (!interaction.guild) {
        return false;
    }

    // Check if the user is the bot owner
    // client.application.owner is a User or Team object, need to get its ID
    const botOwner = await client.application.fetch(); // Fetches application info including owner
    const isOwner = (botOwner.owner.id === interaction.user.id);
    if (isOwner) {
        return true;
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
    const botOwner = await client.application.fetch();
    return botOwner.owner.id === interaction.user.id;
}

module.exports = {
    isServerModOrAdmin,
    isOwner
};
