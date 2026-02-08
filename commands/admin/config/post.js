const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ChannelSelectMenuBuilder, ComponentType, MessageFlags, ChannelType } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const postStore = new JsonStore('editable_posts.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('post')
        .setDescription('Manage editable posts.'),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('post_new').setLabel('New Post').setStyle(ButtonStyle.Success).setEmoji('✨'),
            new ButtonBuilder().setCustomId('post_edit').setLabel('Edit Post').setStyle(ButtonStyle.Primary).setEmoji('✏️'),
            new ButtonBuilder().setCustomId('post_delete').setLabel('Delete Post').setStyle(ButtonStyle.Danger).setEmoji('🗑️')
        );

        const response = await interaction.reply({ 
            content: "Editable Post Manager:", 
            components: [row], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async i => {
            if (i.customId === 'post_new') {
                const modal = new ModalBuilder().setCustomId('post_new_modal').setTitle('New Post');
                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('name').setLabel("Unique ID").setStyle(TextInputStyle.Short).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('content').setLabel("Content").setStyle(TextInputStyle.Paragraph).setRequired(true))
                );
                await i.showModal(modal);
                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'post_new_modal' && s.user.id === i.user.id });
                    const name = submit.fields.getTextInputValue('name');
                    const content = submit.fields.getTextInputValue('content');
                    
                    if (postStore.get(name)) return submit.reply({ content: "Name taken.", flags: [MessageFlags.Ephemeral] });

                    // Channel Select
                    const chRow = new ActionRowBuilder().addComponents(
                        new ChannelSelectMenuBuilder().setCustomId('post_channel').setPlaceholder('Select Channel').setChannelTypes(ChannelType.GuildText)
                    );
                    const chPrompt = await submit.reply({ content: "Select Channel:", components: [chRow], flags: [MessageFlags.Ephemeral], fetchReply: true });
                    const chSubmit = await chPrompt.awaitMessageComponent({ componentType: ComponentType.ChannelSelect, time: 60000 });
                    const chId = chSubmit.values[0];
                    const channel = interaction.guild.channels.cache.get(chId);

                    const msg = await channel.send(content);
                    postStore.set(name, { messageId: msg.id, channelId: chId, isEmbed: false });
                    await chSubmit.update({ content: `✅ Post '${name}' created.`, components: [] });

                } catch (e) {}
            }
            else if (i.customId === 'post_edit') {
                const modal = new ModalBuilder().setCustomId('post_edit_modal').setTitle('Edit Post');
                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('name').setLabel("Unique ID").setStyle(TextInputStyle.Short).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('content').setLabel("New Content").setStyle(TextInputStyle.Paragraph).setRequired(true))
                );
                await i.showModal(modal);
                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'post_edit_modal' && s.user.id === i.user.id });
                    const name = submit.fields.getTextInputValue('name');
                    const content = submit.fields.getTextInputValue('content');
                    const post = postStore.get(name);
                    if (!post) return submit.reply({ content: "Not found.", flags: [MessageFlags.Ephemeral] });

                    const ch = await interaction.guild.channels.fetch(post.channelId);
                    const msg = await ch.messages.fetch(post.messageId);
                    await msg.edit(content);
                    await submit.reply({ content: "✅ Updated.", flags: [MessageFlags.Ephemeral] });
                } catch(e) {}
            }
            else if (i.customId === 'post_delete') {
                const modal = new ModalBuilder().setCustomId('post_del_modal').setTitle('Delete Post');
                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('name').setLabel("Unique ID").setStyle(TextInputStyle.Short).setRequired(true))
                );
                await i.showModal(modal);
                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'post_del_modal' && s.user.id === i.user.id });
                    const name = submit.fields.getTextInputValue('name');
                    const post = postStore.get(name);
                    if (post) {
                        try {
                            const ch = await interaction.guild.channels.fetch(post.channelId);
                            const msg = await ch.messages.fetch(post.messageId);
                            await msg.delete();
                        } catch(e) {}
                        postStore.delete(name);
                        await submit.reply({ content: "✅ Deleted.", flags: [MessageFlags.Ephemeral] });
                    } else {
                        await submit.reply({ content: "Not found.", flags: [MessageFlags.Ephemeral] });
                    }
                } catch(e) {}
            }
        });
    }
};
