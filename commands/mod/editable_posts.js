const { SlashCommandBuilder, ChannelType } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');
const { JsonStore } = require('../../services/storage/json_store');

const db = new JsonStore('editable_posts.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('post')
        .setDescription('Manages editable bot posts.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('new')
                .setDescription('Creates a new editable post.')
                .addStringOption(option => option.setName('name').setDescription('A unique name for this post.').setRequired(true))
                .addChannelOption(option => option.setName('channel').setDescription('The channel to post in.').setRequired(true).addChannelTypes(ChannelType.GuildText))
                .addStringOption(option => option.setName('content').setDescription('The initial content of the post.').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('edit')
                .setDescription('Edits an existing post.')
                .addStringOption(option => option.setName('name').setDescription('The name of the post to edit.').setRequired(true))
                .addStringOption(option => option.setName('new_content').setDescription('The new content for the post.').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('delete')
                .setDescription('Deletes an existing post.')
                .addStringOption(option => option.setName('name').setDescription('The name of the post to delete.').setRequired(true))
        ),

    async execute(client, interaction) {
        if (!await isServerModOrAdmin(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", ephemeral: true });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'new') {
            const name = interaction.options.getString('name');
            const channel = interaction.options.getChannel('channel');
            const content = interaction.options.getString('content');

            if (db.get(name)) {
                return interaction.reply({ content: `A post named "${name}" already exists.`, ephemeral: true });
            }

            try {
                const message = await channel.send(content);
                db.set(name, { messageId: message.id, channelId: channel.id });
                await interaction.reply({ content: `✅ Created post "${name}" in ${channel}.`, ephemeral: true });
            } catch (error) {
                console.error("Failed to create new post:", error);
                await interaction.reply({ content: "❌ Failed to create the post. Check my permissions in that channel.", ephemeral: true });
            }

        } else if (subcommand === 'edit') {
            const name = interaction.options.getString('name');
            const newContent = interaction.options.getString('new_content');
            
            const post = db.get(name);
            if (!post) {
                return interaction.reply({ content: `A post named "${name}" does not exist.`, ephemeral: true });
            }

            try {
                const channel = await client.channels.fetch(post.channelId);
                const message = await channel.messages.fetch(post.messageId);
                await message.edit(newContent);
                await interaction.reply({ content: `✅ Edited post "${name}".`, ephemeral: true });
            } catch (error) {
                console.error(`Failed to edit post "${name}":`, error);
                await interaction.reply({ content: "❌ Failed to edit the post. It might have been deleted, or I can't access it.", ephemeral: true });
            }

        } else if (subcommand === 'delete') {
            const name = interaction.options.getString('name');
            
            const post = db.get(name);
            if (!post) {
                return interaction.reply({ content: `A post named "${name}" does not exist.`, ephemeral: true });
            }

            try {
                const channel = await client.channels.fetch(post.channelId);
                const message = await channel.messages.fetch(post.messageId);
                await message.delete();
                db.delete(name);
                await interaction.reply({ content: `✅ Deleted post "${name}".`, ephemeral: true });
            } catch (error) {
                console.error(`Failed to delete post "${name}":`, error);
                db.delete(name); // Delete from DB even if message deletion fails
                await interaction.reply({ content: "❌ Failed to delete the message from the channel (it may have already been deleted). Removed it from the database.", ephemeral: true });
            }
        }
    },
};
