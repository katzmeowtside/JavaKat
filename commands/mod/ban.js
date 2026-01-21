const { MessageFlags, SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');
const { sendLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bans a user from the server.')
        .addUserOption(option => option.setName('user').setDescription('The user to ban.').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('The reason for banning.').setRequired(false))
        .addBooleanOption(option => option.setName('delete_messages').setDescription('Delete messages from the past 7 days?').setRequired(false)),
    async execute(client, interaction) {
        if (!await isServerModOrAdmin(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const deleteMessages = interaction.options.getBoolean('delete_messages') || false;
        
        // Check if user is bannable if they are in the guild
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        if (member && !member.bannable) {
            return interaction.reply({ content: "I cannot ban this user. My role might be lower than theirs, or they are an admin.", flags: [MessageFlags.Ephemeral] });
        }

        try {
            await interaction.guild.members.ban(user, { 
                reason: reason, 
                deleteMessageSeconds: deleteMessages ? 604800 : 0 
            });
            
            await interaction.reply({ content: `🔨 **Banned** ${user.tag} for: ${reason}` });
            await sendLog(client, interaction.guild.id, `🔨 **Ban**: ${interaction.user} banned ${user.tag} (\\\`${user.id}\\\`). Reason: ${reason}`);
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: `❌ Failed to ban ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
