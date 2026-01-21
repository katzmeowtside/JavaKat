const { MessageFlags, SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Lists all available commands.'),
    async execute(client, interaction) {
        const commands = client.commands;
        
        const embed = new EmbedBuilder()
            .setColor(0x0099FF)
            .setTitle('KatBot Commands')
            .setDescription('Here are my available protocols:');

        const commandList = [];
        commands.forEach(cmd => {
            commandList.push(`**/${cmd.data.name}**: ${cmd.data.description}`);
        });

        // Split into chunks if too long (simple split for now)
        if (commandList.join('\n').length > 2048) {
             embed.setDescription(commandList.slice(0, 20).join('\n'));
             // Note: A robust help command would use pagination
        } else {
             embed.setDescription(commandList.join('\n'));
        }

        await interaction.reply({ embeds: [embed] });
    },
};
