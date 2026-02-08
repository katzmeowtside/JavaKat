const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ComponentType, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder().setName('help').setDescription('List commands.'),
    async execute(interaction) {
        const categories = {
            'core': { name: '⚙️ Core', description: 'Basic info and utils.' },
            'admin': { name: '🛠️ Admin', description: 'Moderation and config.' },
            'fun': { name: '🎉 Fun', description: 'Interactions and magic.' },
            'art': { name: '🎨 Art', description: 'Image generation.' },
            'witch': { name: '🌙 Witch', description: 'Witchcraft tools.' },
            'ai': { name: '🧠 Memory', description: 'Persistent state.' }
        };

        const categorizedCommands = {};
        interaction.client.commands.forEach(cmd => {
            const cat = cmd.category || 'core';
            if (!categorizedCommands[cat]) categorizedCommands[cat] = [];
            categorizedCommands[cat].push(cmd);
        });

        const createEmbed = (catKey) => {
            const info = categories[catKey] || { name: 'Other', description: 'Misc' };
            const embed = new EmbedBuilder().setColor(0x000000).setTitle(info.name).setDescription(info.description);
            const cmds = categorizedCommands[catKey] || [];
            cmds.forEach(cmd => {
                const d = cmd.data.toJSON();
                // Check if it has subcommands/groups
                const hasSub = d.options && d.options.some(o => o.type === 1 || o.type === 2);
                
                if (hasSub) {
                    d.options.forEach(opt => {
                        if (opt.type === 1) embed.addFields({ name: `/${d.name} ${opt.name}`, value: opt.description, inline: false });
                        else if (opt.type === 2) { // Group
                            opt.options.forEach(sub => embed.addFields({ name: `/${d.name} ${opt.name} ${sub.name}`, value: sub.description, inline: false }));
                        }
                    });
                } else {
                    embed.addFields({ name: `/${d.name}`, value: d.description, inline: false });
                }
            });
            return embed;
        };

        const initialEmbed = new EmbedBuilder().setColor(0x000000).setTitle('🐱 KatBot Commands').setDescription('Select a category.');
        const menu = new StringSelectMenuBuilder().setCustomId('help_menu').setPlaceholder('Category...')
            .addOptions(Object.keys(categories).filter(k => categorizedCommands[k] && categorizedCommands[k].length > 0).map(k => new StringSelectMenuOptionBuilder().setLabel(categories[k].name).setValue(k)));
        
        const res = await interaction.reply({ embeds: [initialEmbed], components: [new ActionRowBuilder().addComponents(menu)] });
        
        const col = res.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 300000 });
        col.on('collect', async i => {
            if(i.user.id !== interaction.user.id) return i.reply({ content: "Not yours.", flags: [MessageFlags.Ephemeral] });
            await i.update({ embeds: [createEmbed(i.values[0])] });
        });
    }
};
