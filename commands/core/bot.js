const { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    StringSelectMenuBuilder, 
    StringSelectMenuOptionBuilder, 
    ComponentType,
    MessageFlags,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const fs = require('fs');
const path = require('path');
const { logInfo, logError } = require('../../services/logging/file_logger');
const { sendErrorLog } = require('../../services/logging/logger');

// Helper for forhire
function getInfo(fileName) {
    try {
        return fs.readFileSync(path.join(__dirname, '..', '..', 'commands', 'core', 'buildabot', fileName), 'utf-8');
    } catch (error) {
        return `Error reading ${fileName}.`;
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('bot')
        .setDescription('Core bot information and utilities.')
        .addSubcommand(sub => sub.setName('help').setDescription('List commands.'))
        .addSubcommand(sub => sub.setName('ping').setDescription('Check latency.'))
        .addSubcommand(sub => sub.setName('about').setDescription('Developer info.'))
        .addSubcommand(sub => sub.setName('premium').setDescription('Premium info.'))
        .addSubcommand(sub => sub.setName('feedback').setDescription('Send feedback.')
            .addStringOption(o => o.setName('type').setDescription('Type').setRequired(true).addChoices({name:'Bug',value:'bug'},{name:'Suggestion',value:'suggestion'},{name:'General',value:'feedback'}))
            .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)))
        .addSubcommand(sub => sub.setName('hire').setDescription('Apply for custom bot.'))
        .addSubcommandGroup(group => 
            group.setName('forhire').setDescription('Custom bot info menus.')
                .addSubcommand(sub => sub.setName('list_features').setDescription('Feature menu.'))
                .addSubcommand(sub => sub.setName('list_vibes').setDescription('Vibe menu.'))
                .addSubcommand(sub => sub.setName('list_providers').setDescription('API providers.'))
                .addSubcommand(sub => sub.setName('list_models').setDescription('Models.'))
                .addSubcommand(sub => sub.setName('view_pricing').setDescription('Pricing.'))
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const group = interaction.options.getSubcommandGroup();

        if (subcommand === 'help') {
            const categories = {
                'core': { name: '⚙️ Core', description: 'Basic info and utils.' },
                'admin': { name: '🛠️ Admin', description: 'Moderation and config.' },
                'fun': { name: '🎉 Fun', description: 'Interactions and magic.' },
                'art': { name: '🎨 Art', description: 'Image generation.' },
                'minigames': { name: '🎮 Games', description: 'Mini-games.' },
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
                    // List subcommands if available
                    if (d.options) {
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
                .addOptions(Object.keys(categories).filter(k => categorizedCommands[k]).map(k => new StringSelectMenuOptionBuilder().setLabel(categories[k].name).setValue(k)));
            
            const res = await interaction.reply({ embeds: [initialEmbed], components: [new ActionRowBuilder().addComponents(menu)] });
            
            const col = res.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 300000 });
            col.on('collect', async i => {
                if(i.user.id !== interaction.user.id) return i.reply({ content: "Not yours.", flags: [MessageFlags.Ephemeral] });
                await i.update({ embeds: [createEmbed(i.values[0])] });
            });
        }
        else if (subcommand === 'ping') {
            await interaction.reply('Pong!');
        }
        else if (subcommand === 'about') {
            const embed = new EmbedBuilder().setTitle('🐱 About').setDescription('Dev: <@1429887737053581474>').setColor(0x000000);
            await interaction.reply({ embeds: [embed] });
        }
        else if (subcommand === 'premium') {
            const embed = new EmbedBuilder().setTitle('💎 Premium').setDescription('Support the dev for perks.').setColor(0x000000);
            await interaction.reply({ embeds: [embed] });
        }
        else if (subcommand === 'feedback') {
            const type = interaction.options.getString('type');
            const msg = interaction.options.getString('message');
            const embed = new EmbedBuilder().setTitle(`Feedback: ${type}`).setDescription(msg).addFields({ name: 'User', value: interaction.user.tag });
            
            // Try DM owner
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
        else if (subcommand === 'hire') {
            const modal = new ModalBuilder().setCustomId('hireDevModal').setTitle('Bot App');
            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('botName').setLabel("Bot Name").setStyle(TextInputStyle.Short).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('corePurpose').setLabel("Purpose").setStyle(TextInputStyle.Paragraph).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('features').setLabel("Features").setStyle(TextInputStyle.Paragraph).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('vibe').setLabel("Vibe").setStyle(TextInputStyle.Paragraph).setRequired(true))
            );
            await interaction.showModal(modal);
        }
        else if (group === 'forhire') {
            const map = {
                'list_features': ['FEAT MENU.txt', '📝 Features'],
                'list_vibes': ['vibe.txt', '🎭 Vibes'],
                'list_providers': ['APIPROVIDERS.txt', '🔌 Providers'],
                'list_models': ['models.txt', '🧠 Models'],
                'view_pricing': ['pricemenu.txt', '💰 Pricing']
            };
            const [file, title] = map[subcommand];
            const content = getInfo(file);
            const embeds = [];
            for(let i=0; i<content.length; i+=4096) {
                embeds.push(new EmbedBuilder().setTitle(i===0?title:'').setDescription(content.substring(i, i+4096)).setColor(0x5865F2));
            }
            await interaction.reply({ embeds, flags: [MessageFlags.Ephemeral] });
        }
    }
};
