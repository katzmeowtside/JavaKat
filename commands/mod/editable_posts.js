const { MessageFlags, SlashCommandBuilder, ChannelType } = require('discord.js');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');
const { JsonStore } = require('../../services/storage/json_store');

const db = new JsonStore('editable_posts.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('post')
        .setDescription('Manages editable bot posts. MOD/ADMIN only')
        .addSubcommandGroup(group =>
            group
                .setName('editable_posts')
                .setDescription('Editable post management.')
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('new')
                        .setDescription('Creates a new editable post.')
                        .addStringOption(option => option.setName('name').setDescription('A unique name for this post.').setRequired(true))
                        .addStringOption(option => option.setName('content').setDescription('The initial content of the post.').setRequired(true))
                        .addBooleanOption(option => option.setName('embed').setDescription('Send as an embed? (T/F)').setRequired(true))
                        .addChannelOption(option => option.setName('channel').setDescription('The channel to post in.').setRequired(false).addChannelTypes(ChannelType.GuildText))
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
                )
        ),

    async execute(client, interaction) {
        const isUserOwner = await isOwner(client, interaction);
        const isUserMod = await isServerModOrAdmin(client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'new') {
            const name = interaction.options.getString('name');
            const channel = interaction.options.getChannel('channel') || interaction.channel;
            const content = interaction.options.getString('content');
            const useEmbed = interaction.options.getBoolean('embed');

            if (db.get(name)) {
                return interaction.reply({ content: `A post named "${name}" already exists.`, flags: [MessageFlags.Ephemeral] });
            }

            try {
                let message;
                if (useEmbed) {
                    const { EmbedBuilder } = require('discord.js');
                    const embed = new EmbedBuilder().setDescription(content).setColor(0x00AE86);
                    message = await channel.send({ embeds: [embed] });
                } else {
                    message = await channel.send(content);
                }
                
                db.set(name, { messageId: message.id, channelId: channel.id, isEmbed: useEmbed });
                await interaction.reply({ content: `✅ Created post "${name}" in ${channel}.`, flags: [MessageFlags.Ephemeral] });
            } catch (error) {
                console.error("Failed to create new post:", error);
                await interaction.reply({ content: "❌ Failed to create the post. Check my permissions in that channel.", flags: [MessageFlags.Ephemeral] });
            }

        } else if (subcommand === 'edit') {
            const name = interaction.options.getString('name');
            const newContent = interaction.options.getString('new_content');
            
            const post = db.get(name);
            if (!post) {
                return interaction.reply({ content: `A post named "${name}" does not exist.`, flags: [MessageFlags.Ephemeral] });
            }

            try {
                const channel = await client.channels.fetch(post.channelId);
                const message = await channel.messages.fetch(post.messageId);
                
                if (post.isEmbed) {
                    const { EmbedBuilder } = require('discord.js');
                    const embed = new EmbedBuilder().setDescription(newContent).setColor(0x00AE86);
                    await message.edit({ embeds: [embed] });
                } else {
                    await message.edit(newContent);
                }
                
                await interaction.reply({ content: `✅ Edited post "${name}".`, flags: [MessageFlags.Ephemeral] });
            } catch (error) {
                console.error(`Failed to edit post "${name}":`, error);
                await interaction.reply({ content: "❌ Failed to edit the post. It might have been deleted, or I can't access it.", flags: [MessageFlags.Ephemeral] });
            }

        } else if (subcommand === 'delete') {
            const name = interaction.options.getString('name');
            
            const post = db.get(name);
            if (!post) {
                return interaction.reply({ content: `A post named "${name}" does not exist.`, flags: [MessageFlags.Ephemeral] });
            }

            try {
                const channel = await client.channels.fetch(post.channelId);
                const message = await channel.messages.fetch(post.messageId);
                await message.delete();
                db.delete(name);
                await interaction.reply({ content: `✅ Deleted post "${name}".`, flags: [MessageFlags.Ephemeral] });
            } catch (error) {
                console.error(`Failed to delete post "${name}":`, error);
                db.delete(name); // Delete from DB even if message deletion fails
                await interaction.reply({ content: "❌ Failed to delete the message from the channel (it may have already been deleted). Removed it from the database.", flags: [MessageFlags.Ephemeral] });
            }
        }
    },
};