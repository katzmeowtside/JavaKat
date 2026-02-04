const { JsonStore } = require('../storage/json_store');
const { MessageFlags } = require('discord.js');
const { logError } = require('../logging/file_logger');

// Shared store instance
const rrStore = new JsonStore('react_role.json');

/**
 * Recursively find a button configuration by its custom_id within the store data.
 */
function findButtonConfig(data, customId) {
    if (!data || typeof data !== 'object') return null;

    // If it has buttons, check them
    if (data.buttons && Array.isArray(data.buttons)) {
        const found = data.buttons.find(b => b.custom_id === customId);
        if (found) return found;
    }

    // Otherwise recurse into objects
    for (const key in data) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
            const result = findButtonConfig(data[key], customId);
            if (result) return result;
        }
    }
    return null;
}

async function handleReactRoleInteraction(interaction) {
    if (!interaction.isButton()) return;

    const messageId = interaction.message.id;
    const configKey = String(messageId);
    
    // Check if this message has a React Role configuration
    let config = rrStore.get(configKey);
    
    // Fallback: If not found by message ID directly, search globally in the store
    // (Handles legacy nested structures like guildId -> channelId -> messageId)
    let buttonConfig = null;
    if (config) {
        buttonConfig = config.buttons ? config.buttons.find(b => b.custom_id === interaction.customId) : null;
    }

    if (!buttonConfig) {
        buttonConfig = findButtonConfig(rrStore.all(), interaction.customId);
    }

    if (!buttonConfig) return; // Not a react role button we recognize

    const roleId = String(buttonConfig.role);
    const role = interaction.guild.roles.cache.get(roleId);

    if (!role) {
        return interaction.reply({ content: "❌ Role no longer exists.", flags: [MessageFlags.Ephemeral] });
    }

    const member = interaction.member;
    if (!member) {
        return interaction.reply({ content: "❌ Member data not found.", flags: [MessageFlags.Ephemeral] });
    }

    try {
        if (member.roles.cache.has(roleId)) {
            await member.roles.remove(role, "Reaction Role Remove");
            await interaction.reply({ content: `❌ **${role.name}** has been removed from you.`, flags: [MessageFlags.Ephemeral] });
        } else {
            await member.roles.add(role, "Reaction Role Add");
            await interaction.reply({ content: `✅ **${role.name}** has been added to you.`, flags: [MessageFlags.Ephemeral] });
        }
    } catch (error) {
        logError(error, "ReactRole Error");
        await interaction.reply({ content: `❌ I cannot manage role **${role.name}**. Check my permissions and hierarchy.`, flags: [MessageFlags.Ephemeral] });
    }
}

module.exports = {
    handleReactRoleInteraction,
    rrStore // Exporting store to be used by the command file as well
};