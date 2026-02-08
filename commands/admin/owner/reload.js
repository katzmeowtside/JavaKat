const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isOwner } = require('../../../services/permissions/checks');
const fs = require('fs');
const path = require('path');

module.exports = {
    data: new SlashCommandBuilder().setName('reload').setDescription('Reload commands (Owner only).'),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) return interaction.reply({ content: "🚫 Owner only.", flags: [MessageFlags.Ephemeral] });
        
        interaction.client.commands.clear();
        const commandsPath = path.join(__dirname, '..', '..', '..', 'commands');
        
        const loadCommands = (dir) => {
            const files = fs.readdirSync(dir);
            for (const file of files) {
                const filePath = path.join(dir, file);
                if (fs.statSync(filePath).isDirectory()) {
                    loadCommands(filePath);
                } else if (file.endsWith('.js')) {
                    delete require.cache[require.resolve(filePath)];
                    const command = require(filePath);
                    if ('data' in command && 'execute' in command) {
                        interaction.client.commands.set(command.data.name, command);
                    }
                }
            }
        };
        
        try {
            loadCommands(commandsPath);
            await interaction.reply({ content: `✅ Reloaded commands.`, flags: [MessageFlags.Ephemeral] });
        } catch(e) {
            await interaction.reply({ content: `Error: ${e.message}`, flags: [MessageFlags.Ephemeral] });
        }
    }
};
