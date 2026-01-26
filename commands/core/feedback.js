const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { logInfo, logError } = require('../../services/logging/file_logger');
const { sendErrorLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('feedback')
        .setDescription('Submit feedback, suggestions, or report bugs to the developer.')
        .addStringOption(option =>
            option.setName('type')
                .setDescription('The type of feedback')
                .setRequired(true)
                .addChoices(
                    { name: '🐛 Bug Report', value: 'bug' },
                    { name: '💡 Suggestion', value: 'suggestion' },
                    { name: '💭 General Feedback', value: 'feedback' }
                ))
        .addStringOption(option =>
            option.setName('message')
                .setDescription('Your message (be specific!)')
                .setRequired(true)),
    async execute(interaction) {
        const type = interaction.options.getString('type');
        const messageContent = interaction.options.getString('message');

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        try {
            // 1. Create the Embed
            const embed = new EmbedBuilder()
                .setTitle(`New ${type.charAt(0).toUpperCase() + type.slice(1)}`)
                .setColor(type === 'bug' ? 0xFF0000 : (type === 'suggestion' ? 0xFFFF00 : 0x0000FF))
                .addFields(
                    { name: 'User', value: `${interaction.user.tag} (
` + '`' + `${interaction.user.id}` + '`' + `)`, inline: true },
                    { name: 'Server', value: interaction.guild ? `${interaction.guild.name} (
` + '`' + `${interaction.guild.id}` + '`' + `)` : 'DMs', inline: true },
                    { name: 'Message', value: messageContent }
                )
                .setTimestamp();

            // 2. Fetch Owner and Send DM
            const application = await interaction.client.application.fetch();
            const owner = application.owner;

            if (owner) {
                // Handle Team owners vs Single User owners
                // (though for most bots it's a User, Teams have an ownerId but the object is different)
                // We'll assume User for now or handle the send if it's a user.
                // If it's a Team, we might need to iterate members, but usually 'owner' prop on app fetch is the team if it's a team?
                // actually djs docs say app.owner is User | Team.
                
                let success = false;

                if (owner.send) {
                     // It's a User
                    await owner.send({ embeds: [embed] });
                    success = true;
                } else if (owner.members) {
                    // It's a Team, send to all members? Or just the ownerId of the team?
                    // Let's just try to send to the team owner for now if possible, or iterate.
                    // For simplicity, let's log to file if we can't easily DM.
                    // Actually, let's try to find the team owner user object.
                    const teamOwnerId = owner.ownerId;
                    const teamOwner = await interaction.client.users.fetch(teamOwnerId).catch(() => null);
                    if (teamOwner) {
                         await teamOwner.send({ embeds: [embed] });
                         success = true;
                    }
                }

                if (success) {
                    logInfo(`Feedback received from ${interaction.user.tag} (${type}): ${messageContent}`);
                    return interaction.editReply({ content: "✅ Your feedback has been sent directly to the developer! Thank you." });
                }
            }

            // Fallback: Log to file if DM failed or owner not found
            logInfo(`[FEEDBACK FALLBACK] From ${interaction.user.tag} (${type}): ${messageContent}`);
            await interaction.editReply({ content: "✅ Your feedback has been recorded (logged). Thank you!" });

        } catch (error) {
            logError(error, `Feedback Error | User: ${interaction.user.tag} (${interaction.user.id})`);
            await sendErrorLog(interaction.client, error, interaction);
            // Still tell the user it was likely recorded if we logged it, but if the catch block hit, maybe not.
            await interaction.editReply({ content: "❌ An error occurred while sending your feedback. Please try again later." });
        }
    },
};