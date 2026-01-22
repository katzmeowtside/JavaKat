const { SlashCommandBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mock')
        .setDescription('Mock a user by echoing their messages in a silly voice for 1 minute.')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('The user to mock.')
                .setRequired(true)),
    async execute(client, interaction) {
        const targetUser = interaction.options.getUser('user');
        
        // Don't let users mock the bot or themselves (optional, but safer)
        if (targetUser.id === client.user.id) {
            return interaction.reply({ content: "I'm not mocking myself, darling.", flags: [MessageFlags.Ephemeral] });
        }

        // Set mocking state
        // We assume client.mockingState exists (we'll add it to bot.js)
        const duration = 60 * 1000; // 1 minute
        const expiresAt = Date.now() + duration;

        client.mockingState.set(targetUser.id, expiresAt);

        await interaction.reply({ 
            content: `🦜 **Mocking Enabled:** I will repeat everything ${targetUser} says for the next minute.`, 
            // allowedMentions: { parse: [] } 
        });

        // Auto-cleanup happens in the message event, but we can also set a timeout to clean memory
        setTimeout(() => {
            if (client.mockingState.get(targetUser.id) === expiresAt) {
                client.mockingState.delete(targetUser.id);
            }
        }, duration);
    },
};
