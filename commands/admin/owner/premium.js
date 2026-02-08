const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ComponentType, MessageFlags } = require('discord.js');
const { isOwner } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const premiumStore = new JsonStore('premium_users.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('premium')
        .setDescription('Manage premium users (Owner only).'),

    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Developer only.", flags: [MessageFlags.Ephemeral] });
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('prem_list').setLabel('List Users').setStyle(ButtonStyle.Primary).setEmoji('📜'),
            new ButtonBuilder().setCustomId('prem_add').setLabel('Add User').setStyle(ButtonStyle.Success).setEmoji('➕'),
            new ButtonBuilder().setCustomId('prem_remove').setLabel('Remove User').setStyle(ButtonStyle.Danger).setEmoji('➖')
        );

        const response = await interaction.reply({ 
            content: "Premium Management:", 
            components: [row], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async i => {
            if (i.customId === 'prem_list') {
                const list = Object.entries(premiumStore.all()).map(([id, d]) => `<@${id}>: ${d.tier}`).join('\n') || "None.";
                await i.reply({ content: `**Premium Users:**\n${list}`, flags: [MessageFlags.Ephemeral] });
            }
            else if (i.customId === 'prem_add') {
                const userRow = new ActionRowBuilder().addComponents(
                    new UserSelectMenuBuilder().setCustomId('prem_user_sel').setPlaceholder('Select User')
                );
                const msg = await i.reply({ content: "Select User to Add:", components: [userRow], flags: [MessageFlags.Ephemeral], fetchReply: true });
                try {
                    const userSubmit = await msg.awaitMessageComponent({ componentType: ComponentType.UserSelect, time: 60000 });
                    const userId = userSubmit.values[0];

                    // Select Tier
                    const tierRow = new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder().setCustomId('prem_tier').setPlaceholder('Select Tier').addOptions(
                            { label: 'Standard', value: 'standard' },
                            { label: 'Gold', value: 'gold' },
                            { label: 'Platinum', value: 'platinum' }
                        )
                    );
                    const tierMsg = await userSubmit.reply({ content: "Select Tier:", components: [tierRow], flags: [MessageFlags.Ephemeral], fetchReply: true });
                    const tierSubmit = await tierMsg.awaitMessageComponent({ componentType: ComponentType.StringSelect, time: 60000 });
                    
                    premiumStore.set(userId, { tier: tierSubmit.values[0], added_at: Date.now(), added_by: interaction.user.id });
                    await tierSubmit.update({ content: `✅ Added <@${userId}> as ${tierSubmit.values[0]}.`, components: [] });

                } catch(e) {}
            }
            else if (i.customId === 'prem_remove') {
                const userRow = new ActionRowBuilder().addComponents(
                    new UserSelectMenuBuilder().setCustomId('prem_rem_sel').setPlaceholder('Select User to Remove')
                );
                const msg = await i.reply({ content: "Select User to Remove:", components: [userRow], flags: [MessageFlags.Ephemeral], fetchReply: true });
                try {
                    const userSubmit = await msg.awaitMessageComponent({ componentType: ComponentType.UserSelect, time: 60000 });
                    const userId = userSubmit.values[0];
                    if (premiumStore.get(userId)) {
                        premiumStore.delete(userId);
                        await userSubmit.update({ content: `✅ Removed <@${userId}>.`, components: [] });
                    } else {
                        await userSubmit.update({ content: "User not found.", components: [] });
                    }
                } catch(e) {}
            }
        });
    }
};