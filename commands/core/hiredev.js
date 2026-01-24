const { SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('hiredev')
        .setDescription('Opens an application form to hire the developer for a custom bot.'),
    async execute(client, interaction) {
        const modal = new ModalBuilder()
            .setCustomId('hireDevModal')
            .setTitle('Custom Discord Bot Application');

        // Create the text input components
        const botNameInput = new TextInputBuilder()
            .setCustomId('botName')
            .setLabel("What should be the name of your bot?")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('e.g., My Awesome Bot, Server Helper, etc.')
            .setRequired(true);

        const corePurposeInput = new TextInputBuilder()
            .setCustomId('corePurpose')
            .setLabel("What is the bot's primary purpose?")
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('e.g., Moderation, Economy/Games, Entertainment, etc.')
            .setRequired(true);

        const featuresInput = new TextInputBuilder()
            .setCustomId('features')
            .setLabel("What specific features are you looking for?")
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('e.g., AI chat, image generation, welcome messages, specific games...')
            .setRequired(true);

        const vibeInput = new TextInputBuilder()
            .setCustomId('vibe')
            .setLabel("Describe the desired personality/vibe.")
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('e.g., Saintly, UwU, Spicy, Evil, or your own custom idea.')
            .setRequired(true);
            
        const apiProviderInput = new TextInputBuilder()
            .setCustomId('apiProvider')
            .setLabel("Preferred AI API Provider? (if any)")
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('e.g., DeepSeek, Groq, Google, OpenAI, or leave blank.')
            .setRequired(false);

        const specialRequestsInput = new TextInputBuilder()
            .setCustomId('specialRequests')
            .setLabel("Any other special requests or details?")
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Brain dump anything else you have in mind here.')
            .setRequired(false);

        // Add inputs to the modal
        const firstActionRow = new ActionRowBuilder().addComponents(botNameInput);
        const secondActionRow = new ActionRowBuilder().addComponents(corePurposeInput);
        const thirdActionRow = new ActionRowBuilder().addComponents(featuresInput);
        const fourthActionRow = new ActionRowBuilder().addComponents(vibeInput);
        const fifthActionRow = new ActionRowBuilder().addComponents(apiProviderInput);
        const sixthActionRow = new ActionRowBuilder().addComponents(specialRequestsInput);

        modal.addComponents(firstActionRow, secondActionRow, thirdActionRow, fourthActionRow, fifthActionRow, sixthActionRow);

        // Show the modal to the user
        await interaction.showModal(modal);
    },
};
