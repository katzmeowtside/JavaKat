const { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    StringSelectMenuBuilder, 
    StringSelectMenuOptionBuilder, 
    ComponentType,
    MessageFlags
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Lists all available commands organized by category.'),
    async execute(interaction) {
        // Define Categories
        const categories = {
            'core': { name: '⚙️ Core', description: 'Basic bot functionality and info.' },
            'ai': { name: '🧠 AI & Memory', description: 'Brain-related protocols and chat settings.' },
            'art': { name: '🎨 Art & Design', description: 'Image generation and creative tools.' },
            'mod': { name: '🛠️ Moderation', description: 'Server management and safety protocols.' },
            'minigames': { name: '🎮 Minigames', description: 'Fun activities and games.' },
            'misc': { name: '🧪 Miscellaneous', description: 'Extra utility and symbolic tools.' }
        };

        // Group commands by category
        const categorizedCommands = {};
        interaction.client.commands.forEach(cmd => {
            // Skip commands marked as DEV only
            if (cmd.data.description?.includes('DEV only')) return;

            const cat = cmd.category || 'misc';
            if (!categorizedCommands[cat]) categorizedCommands[cat] = [];
            categorizedCommands[cat].push(cmd);
        });

        // Function to create an embed for a specific category
        const createEmbed = (categoryKey) => {
            const catInfo = categories[categoryKey] || { name: 'Unknown', description: 'N/A' };
            const embed = new EmbedBuilder()
                .setColor(0x000000)
                .setTitle(`KatBot Protocols: ${catInfo.name}`)
                .setDescription(`*${catInfo.description}*`)
                .setTimestamp()
                .setFooter({ text: 'Select a category below to browse commands.' });

            const commands = categorizedCommands[categoryKey] || [];
            if (commands.length === 0) {
                embed.addFields({ name: 'No Commands', value: 'This category is currently empty.' });
            } else {
                commands.sort((a, b) => a.data.name.localeCompare(b.data.name)).forEach(cmd => {
                    const commandData = cmd.data.toJSON();
                    const subcommands = commandData.options?.filter(opt => opt.type === 1); // 1 is SUB_COMMAND

                    if (subcommands && subcommands.length > 0) {
                        subcommands.forEach(sub => {
                            embed.addFields({ 
                                name: `/${commandData.name} ${sub.name}`,
                                value: sub.description || 'No description provided.', 
                                inline: false 
                            });
                        });
                    } else {
                        embed.addFields({ 
                            name: `/${commandData.name}`,
                            value: commandData.description || 'No description provided.', 
                            inline: false 
                        });
                    }
                });
            }
            return embed;
        };

        // Initial Home Embed
        const initialEmbed = new EmbedBuilder()
            .setColor(0x000000)
            .setTitle('🐱 KatBot Command Protocols')
            .setThumbnail(interaction.client.user.displayAvatarURL())
            .setDescription('Welcome. I am KatBot.\nUse the drop-down menu below to navigate through my available command modules.')
            .addFields(
                { name: '🧠 AI Powered', value: 'Built with Gemini 2.5 Flash.', inline: true },
                { name: '🎨 Creative', value: 'Powered by Imagen 4.0.', inline: true }
            )
            .setFooter({ text: 'Select a category to get started.' });

        // Create Select Menu
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('help_category_select')
            .setPlaceholder('📂 Choose a command category...')
            .addOptions(
                Object.entries(categories)
                    .filter(([key]) => categorizedCommands[key] && categorizedCommands[key].length > 0)
                    .map(([key, info]) => 
                        new StringSelectMenuOptionBuilder()
                            .setLabel(info.name)
                            .setDescription(info.description)
                            .setValue(key)
                    )
            );

        const row = new ActionRowBuilder().addComponents(selectMenu);

        const response = await interaction.reply({
            embeds: [initialEmbed],
            components: [row],
            withResponse: true
        });

        // Component Collector
        // Note: With withResponse: true, the return value is a Message object directly in some versions or wrapped. 
        // In discord.js v14.14.1, interaction.reply with withResponse: true returns an InteractionResponse.
        // We can call createMessageComponentCollector on the interaction object or fetch the message.
        const collector = response.resource.message.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            time: 300000 // 5 minutes
        });

        collector.on('collect', async i => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: "You cannot navigate this menu. Run /help yourself!", flags: [MessageFlags.Ephemeral] });
            }

            const selectedCategory = i.values[0];
            const newEmbed = createEmbed(selectedCategory);

            await i.update({ embeds: [newEmbed] });
        });

        collector.on('end', () => {
            const disabledMenu = new StringSelectMenuBuilder()
                .setCustomId('help_disabled')
                .setPlaceholder('Menu expired.')
                .setDisabled(true)
                .addOptions(new StringSelectMenuOptionBuilder().setLabel('None').setValue('none'));
            
            const disabledRow = new ActionRowBuilder().addComponents(disabledMenu);
            interaction.editReply({ components: [disabledRow] }).catch(() => {});
        });
    },
};
