const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ComponentType, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { setSticky, removeSticky, hasSticky } = require('../../../services/mod/sticky_service');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sticky')
        .setDescription('Configure sticky message for this channel.'),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const channelId = interaction.channel.id;
        
        const getEmbed = () => {
            const exists = hasSticky(channelId);
            return {
                title: '📌 Sticky Message',
                description: `**Status:** ${exists ? 'Active' : 'Inactive'}`,
                color: exists ? 0x00FF00 : 0xFF0000
            };
        };

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('sticky_set').setLabel('Set Message').setStyle(ButtonStyle.Primary).setEmoji('📝'),
            new ButtonBuilder().setCustomId('sticky_remove').setLabel('Remove').setStyle(ButtonStyle.Danger).setEmoji('🗑️')
        );

        const response = await interaction.reply({ 
            embeds: [getEmbed()], 
            components: [row], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async i => {
            if (i.customId === 'sticky_set') {
                const modal = new ModalBuilder().setCustomId('sticky_modal').setTitle('Set Sticky Message');
                const input = new TextInputBuilder()
                    .setCustomId('msg_input')
                    .setLabel("Message Content")
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                await i.showModal(modal);

                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'sticky_modal' && s.user.id === i.user.id });
                    setSticky(channelId, submit.fields.getTextInputValue('msg_input'));
                    await submit.update({ embeds: [getEmbed()], components: [row] });
                } catch (e) {}
            }
            else if (i.customId === 'sticky_remove') {
                removeSticky(channelId);
                await i.update({ embeds: [getEmbed()], components: [row] });
            }
        });
    }
};
