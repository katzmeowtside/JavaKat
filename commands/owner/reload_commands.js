const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');
const fs = require('fs');
const path = require('path');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reload_commands')
        .setDescription('Reloads bot commands. (DEV only)'),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const commandsPath = path.join(__dirname, '..', '..', 'commands');
        interaction.client.commands.clear();

        // Helper function to recursively find command files
        function getCommandFiles(dir) {
            let results = [];
            const list = fs.readdirSync(dir);
            list.forEach(file => {
                file = path.join(dir, file);
                const stat = fs.statSync(file);
                if (stat && stat.isDirectory()) {
                    results = results.concat(getCommandFiles(file));
                } else if (file.endsWith('.js')) {
                    results.push(file);
                }
            });
            return results;
        }

        try {
            const commandFiles = getCommandFiles(commandsPath);
            
            for (const file of commandFiles) {
                delete require.cache[require.resolve(file)];
                const command = require(file);
                
                if ('data' in command && 'execute' in command) {
                    interaction.client.commands.set(command.data.name, command);
                }
            }
            
            await interaction.reply({ content: `✅ Reloaded ${interaction.client.commands.size} commands.`, flags: [MessageFlags.Ephemeral] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: `❌ Failed to reload commands: ${error.message}`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
