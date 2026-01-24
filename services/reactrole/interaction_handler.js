const { JsonStore } = require('../storage/json_store');
const { MessageFlags } = require('discord.js');
const { logError } = require('../logging/file_logger');

// We use a shared store instance to ensure we're looking at the same data
const rrStore = new JsonStore('react_role.json');

async function handleReactRoleInteraction(interaction) {
    if (!interaction.isButton()) return;

    const messageId = interaction.message.id;
    const configKey = String(messageId);
    
    // Check if this message has a React Role configuration
    const config = rrStore.get(configKey);
    if (!config) return;

    // Find the specific button config by customId
    const buttonConfig = config.buttons.find(b => b.custom_id === interaction.customId);
    if (!buttonConfig) return; // Not a react role button on this message

    const roleId = buttonConfig.role;
    const role = interaction.guild.roles.cache.get(roleId);

    if (!role) {
        return interaction.reply({ content: "❌ Role no longer exists.", flags: [MessageFlags.Ephemeral] });
    }

    const member = interaction.member; // The user who clicked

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
        await interaction.reply({ content: `❌ I cannot manage role **${role.name}**. Check my permissions.`, flags: [MessageFlags.Ephemeral] });
    }
}

module.exports = {
    handleReactRoleInteraction,
    rrStore // Exporting store to be used by the command file as well
};