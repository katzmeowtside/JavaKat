const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, RoleSelectMenuBuilder, ComponentType, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('autorole')
        .setDescription('Configure auto-role.'),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const guildId = interaction.guild.id;
        
        const getEmbed = () => {
            const conf = configStore.get(guildId) || {};
            const role = conf.autorole_id ? `<@&${conf.autorole_id}>` : 'None';
            const enabled = conf.autorole_enabled ? 'Enabled' : 'Disabled';
            return {
                title: '🛡️ Auto-Role Config',
                description: `**Role:** ${role}
**Status:** ${enabled}`,
                color: conf.autorole_enabled ? 0x00FF00 : 0xFF0000
            };
        };

        const row1 = new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder()
                .setCustomId('autorole_select')
                .setPlaceholder('Select Auto-Role')
        );

        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('autorole_disable').setLabel('Disable').setStyle(ButtonStyle.Danger).setEmoji('🛑')
        );

        const response = await interaction.reply({ 
            embeds: [getEmbed()], 
            components: [row1, row2], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ time: 300000 });

        collector.on('collect', async i => {
            const conf = configStore.get(guildId) || {};

            if (i.customId === 'autorole_select') {
                conf.autorole_id = i.values[0];
                conf.autorole_enabled = true;
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
            else if (i.customId === 'autorole_disable') {
                conf.autorole_enabled = false;
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
        });
    }
};
