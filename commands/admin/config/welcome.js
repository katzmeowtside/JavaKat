const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ChannelSelectMenuBuilder, ComponentType, MessageFlags, ChannelType } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('welcome')
        .setDescription('Configure welcome settings.'),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const guildId = interaction.guild.id;
        
        const getEmbed = () => {
            const conf = configStore.get(guildId) || {};
            const ch = conf.welcome_channel ? `<#${conf.welcome_channel}>` : 'None';
            const msg = conf.welcome_message ? `"${conf.welcome_message}"` : 'Default';
            return {
                title: '👋 Welcome Config',
                description: `**Channel:** ${ch}
**Message:** ${msg}`,
                color: 0x00FF00
            };
        };

        const row1 = new ActionRowBuilder().addComponents(
            new ChannelSelectMenuBuilder()
                .setCustomId('welcome_channel')
                .setPlaceholder('Select Welcome Channel')
                .setChannelTypes(ChannelType.GuildText)
        );

        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('welcome_msg').setLabel('Set Message').setStyle(ButtonStyle.Primary).setEmoji('📝'),
            new ButtonBuilder().setCustomId('welcome_test').setLabel('Test').setStyle(ButtonStyle.Secondary).setEmoji('🧪'),
            new ButtonBuilder().setCustomId('welcome_reset').setLabel('Reset').setStyle(ButtonStyle.Danger).setEmoji('🗑️')
        );

        const response = await interaction.reply({ 
            embeds: [getEmbed()], 
            components: [row1, row2], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ time: 300000 });

        collector.on('collect', async i => {
            const conf = configStore.get(guildId) || {};

            if (i.customId === 'welcome_channel') {
                conf.welcome_channel = i.values[0];
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
            else if (i.customId === 'welcome_msg') {
                const modal = new ModalBuilder().setCustomId('welcome_modal').setTitle('Set Message');
                const input = new TextInputBuilder()
                    .setCustomId('msg_input')
                    .setLabel("Message ({member.mention}, {server.name})")
                    .setStyle(TextInputStyle.Paragraph)
                    .setValue(conf.welcome_message || "")
                    .setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                await i.showModal(modal);

                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'welcome_modal' && s.user.id === i.user.id });
                    conf.welcome_message = submit.fields.getTextInputValue('msg_input');
                    configStore.set(guildId, conf);
                    await submit.update({ embeds: [getEmbed()], components: [row1, row2] });
                } catch (e) {}
            }
            else if (i.customId === 'welcome_test') {
                if (!conf.welcome_channel) return i.reply({ content: "No channel set.", flags: [MessageFlags.Ephemeral] });
                const ch = interaction.guild.channels.cache.get(conf.welcome_channel);
                if (!ch) return i.reply({ content: "Channel not found.", flags: [MessageFlags.Ephemeral] });
                const msg = (conf.welcome_message || "Welcome {member.mention}!").replace(/{member.mention}/g, interaction.user.toString()).replace(/{server.name}/g, interaction.guild.name).replace(/{member.name}/g, interaction.user.username);
                await ch.send(`**[TEST]**
${msg}`);
                await i.reply({ content: "Test sent.", flags: [MessageFlags.Ephemeral] });
            }
            else if (i.customId === 'welcome_reset') {
                conf.welcome_channel = null;
                conf.welcome_message = null;
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
        });
    }
};
