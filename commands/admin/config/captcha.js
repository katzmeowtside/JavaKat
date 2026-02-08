const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, RoleSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ComponentType, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('captcha')
        .setDescription('Configure captcha verification.'),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const guildId = interaction.guild.id;
        
        const getEmbed = () => {
            const conf = configStore.get(guildId) || {};
            const role = conf.verified_role_id ? `<@&${conf.verified_role_id}>` : 'None';
            const captcha = conf.captcha_enabled ? '✅ Enabled' : '❌ Disabled';
            const autokick = conf.verification_enabled ? '✅ Enabled' : '❌ Disabled';
            const grace = conf.verification_grace_period || 15;
            
            return {
                title: '🛡️ Captcha System',
                description: `**Verified Role:** ${role}
**System:** ${captcha}
**Auto-Kick:** ${autokick} (${grace}m grace)`,
                color: conf.captcha_enabled ? 0x00FF00 : 0xFF9900
            };
        };

        const row1 = new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder().setCustomId('captcha_role').setPlaceholder('Select Verified Role')
        );

        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('captcha_toggle').setLabel('Toggle System').setStyle(ButtonStyle.Primary).setEmoji('🛡️'),
            new ButtonBuilder().setCustomId('autokick_toggle').setLabel('Toggle Auto-Kick').setStyle(ButtonStyle.Secondary).setEmoji('👢'),
            new ButtonBuilder().setCustomId('grace_period').setLabel('Grace Period').setStyle(ButtonStyle.Secondary).setEmoji('⏳'),
            new ButtonBuilder().setCustomId('send_msg').setLabel('Send Msg').setStyle(ButtonStyle.Success).setEmoji('📨')
        );

        const response = await interaction.reply({ 
            embeds: [getEmbed()], 
            components: [row1, row2], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ time: 300000 });

        collector.on('collect', async i => {
            const conf = configStore.get(guildId) || {};

            if (i.customId === 'captcha_role') {
                conf.verified_role_id = i.values[0];
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
            else if (i.customId === 'captcha_toggle') {
                conf.captcha_enabled = !conf.captcha_enabled;
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
            else if (i.customId === 'autokick_toggle') {
                conf.verification_enabled = !conf.verification_enabled;
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
            else if (i.customId === 'grace_period') {
                const modal = new ModalBuilder().setCustomId('grace_modal').setTitle('Auto-Kick Grace Period');
                const input = new TextInputBuilder().setCustomId('minutes').setLabel("Minutes").setStyle(TextInputStyle.Short).setRequired(true).setValue(String(conf.verification_grace_period || 15));
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                await i.showModal(modal);
                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'grace_modal' && s.user.id === i.user.id });
                    const mins = parseInt(submit.fields.getTextInputValue('minutes'));
                    if (!isNaN(mins)) {
                        conf.verification_grace_period = mins;
                        configStore.set(guildId, conf);
                        await submit.update({ embeds: [getEmbed()], components: [row1, row2] });
                    }
                } catch(e){}
            }
            else if (i.customId === 'send_msg') {
                if (!conf.verified_role_id) return i.reply({ content: "Set a verified role first!", flags: [MessageFlags.Ephemeral] });
                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`verify_btn_${conf.verified_role_id}`).setLabel('Verify').setStyle(ButtonStyle.Success)
                );
                await interaction.channel.send({ content: "🛡️ **Server Verification**\nClick below to verify.", components: [row] });
                await i.reply({ content: "Verification message sent.", flags: [MessageFlags.Ephemeral] });
            }
        });
    }
};
