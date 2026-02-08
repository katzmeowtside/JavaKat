const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { logInfo, logError } = require('../../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('feedback')
        .setDescription('Send feedback.')
        .addStringOption(o => o.setName('type').setDescription('Type').setRequired(true).addChoices({name:'Bug',value:'bug'},{name:'Suggestion',value:'suggestion'},{name:'General',value:'feedback'}))
        .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

    async execute(interaction) {
        const type = interaction.options.getString('type');
        const msg = interaction.options.getString('message');
        const embed = new EmbedBuilder().setTitle(`Feedback: ${type}`).setDescription(msg).addFields({ name: 'User', value: interaction.user.tag });
        
        try {
            const app = await interaction.client.application.fetch();
            if(app.owner) await app.owner.send({ embeds: [embed] });
            logInfo(`Feedback (${type}): ${msg}`);
            await interaction.reply({ content: "Feedback sent.", flags: [MessageFlags.Ephemeral] });
        } catch(e) {
            logError(e, "Feedback");
            await interaction.reply({ content: "Error sending feedback.", flags: [MessageFlags.Ephemeral] });
        }
    }
};
