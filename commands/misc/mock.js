const { SlashCommandBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mock')
        .setDescription('Mock a user by echoing their messages in a silly voice for 1 minute.')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('The user to mock.')
                .setRequired(true)),
    async execute(interaction) {
        const targetUser = interaction.options.getUser('user');
        
        // Don't let users mock the bot or themselves (optional, but safer)
        if (targetUser.id === interaction.client.user.id) {
            return interaction.reply({ content: "I'm not mocking myself, darling.", flags: [MessageFlags.Ephemeral] });
        }

        // Set mocking state
        // We assume client.mockingState exists (we'll add it to bot.js)
        const duration = 60 * 1000; // 1 minute
        const expiresAt = Date.now() + duration;

        interaction.client.mockingState.set(targetUser.id, expiresAt);

        await interaction.reply({ 
            content: `✔️`, 
            flags: [MessageFlags.Ephemeral]
        });

        // Auto-cleanup happens in the message event, but we can also set a timeout to clean memory
        setTimeout(() => {
            if (interaction.client.mockingState.get(targetUser.id) === expiresAt) {
                interaction.client.mockingState.delete(targetUser.id);
            }
        }, duration);
    },
};
