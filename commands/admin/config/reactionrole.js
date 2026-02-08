const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, RoleSelectMenuBuilder, ComponentType, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { standardRrStore } = require('../../../services/reactrole/standard_handler');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reactionrole')
        .setDescription('Configure reaction roles.'),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('rr_add').setLabel('Add RR').setStyle(ButtonStyle.Success).setEmoji('➕'),
            new ButtonBuilder().setCustomId('rr_remove').setLabel('Remove RR').setStyle(ButtonStyle.Danger).setEmoji('➖')
        );

        const response = await interaction.reply({ 
            content: "Reaction Role Config:", 
            components: [row], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async i => {
            if (i.customId === 'rr_add') {
                const modal = new ModalBuilder().setCustomId('rr_add_modal').setTitle('Add Reaction Role');
                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('msg_id').setLabel("Message ID/Link").setStyle(TextInputStyle.Short).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('emoji').setLabel("Emoji").setStyle(TextInputStyle.Short).setRequired(true))
                );
                await i.showModal(modal);

                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'rr_add_modal' && s.user.id === i.user.id });
                    const msgIdRaw = submit.fields.getTextInputValue('msg_id');
                    const emoji = submit.fields.getTextInputValue('emoji');
                    const msgId = msgIdRaw.split('/').pop();

                    // Now ask for role
                    const roleSelect = new ActionRowBuilder().addComponents(
                        new RoleSelectMenuBuilder().setCustomId('rr_role_select').setPlaceholder('Select Role to Assign')
                    );
                    
                    const rolePrompt = await submit.reply({ content: `Linking ${emoji} on ${msgId}. Select Role:`, components: [roleSelect], flags: [MessageFlags.Ephemeral], fetchReply: true });
                    
                    const roleSubmit = await rolePrompt.awaitMessageComponent({ componentType: ComponentType.RoleSelect, time: 60000 });
                    const roleId = roleSubmit.values[0];

                    // Save
                    let conf = standardRrStore.get(msgId) || { guild: interaction.guild.id, channel: interaction.channel.id, message: msgId, reactions: [] };
                    if (!conf.reactions.some(r => r.emoji === emoji)) {
                        conf.reactions.push({ emoji, role: roleId });
                        standardRrStore.set(msgId, conf);
                        
                        // React to message
                        try {
                            const msg = await interaction.channel.messages.fetch(msgId);
                            await msg.react(emoji);
                        } catch(e) {}

                        await roleSubmit.update({ content: "✅ Reaction Role Added.", components: [] });
                    } else {
                        await roleSubmit.update({ content: "❌ Emoji already exists on this message.", components: [] });
                    }

                } catch (e) {}
            }
            else if (i.customId === 'rr_remove') {
                const modal = new ModalBuilder().setCustomId('rr_rem_modal').setTitle('Remove Reaction Role');
                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('msg_id').setLabel("Message ID/Link").setStyle(TextInputStyle.Short).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('emoji').setLabel("Emoji").setStyle(TextInputStyle.Short).setRequired(true))
                );
                await i.showModal(modal);
                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'rr_rem_modal' && s.user.id === i.user.id });
                    const msgIdRaw = submit.fields.getTextInputValue('msg_id');
                    const emoji = submit.fields.getTextInputValue('emoji');
                    const msgId = msgIdRaw.split('/').pop();

                    let conf = standardRrStore.get(msgId);
                    if (conf) {
                        conf.reactions = conf.reactions.filter(r => r.emoji !== emoji);
                        if (conf.reactions.length === 0) standardRrStore.delete(msgId);
                        else standardRrStore.set(msgId, conf);
                        await submit.reply({ content: "✅ Removed.", flags: [MessageFlags.Ephemeral] });
                    } else {
                        await submit.reply({ content: "Not found.", flags: [MessageFlags.Ephemeral] });
                    }
                } catch(e) {}
            }
        });
    }
};
