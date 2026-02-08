const { SlashCommandBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mock')
        .setDescription('Mock a user.')
        .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)),

    async execute(interaction) {
        const target = interaction.options.getUser('user');
        if (target.id === interaction.client.user.id) return interaction.reply({ content: "No.", flags: [MessageFlags.Ephemeral] });
        const dur = 60000;
        if (!interaction.client.mockingState) interaction.client.mockingState = new Map(); // Safety
        interaction.client.mockingState.set(target.id, Date.now() + dur);
        await interaction.reply({ content: `Mocking ${target.username} for 1m.`, flags: [MessageFlags.Ephemeral] });
        setTimeout(() => { if(interaction.client.mockingState.get(target.id) <= Date.now() + 1000) interaction.client.mockingState.delete(target.id); }, dur);
    }
};
