const { MessageFlags, SlashCommandBuilder, ChannelType } = require('discord.js');
const { JsonStore } = require('../../services/storage/json_store');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('welcome')
        .setDescription('Manage server welcome settings. MOD/ADMIN only')
        .addSubcommand(subcommand =>
            subcommand
                .setName('setchannel')
                .setDescription('Sets the welcome channel.')
                .addChannelOption(option => 
                    option.setName('channel')
                        .setDescription('The channel to send welcome messages to.')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('setmessage')
                .setDescription('Sets the welcome message.')
                .addStringOption(option => 
                    option.setName('message')
                        .setDescription('The welcome message. Use {member.mention}, {member.name}, {server.name}.')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('test')
                .setDescription('Sends a test welcome message.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('status')
                .setDescription('Shows the current welcome configuration.')
        ),
    async execute(client, interaction) {
        const isUserOwner = await isOwner(client, interaction);
        const isUserMod = await isServerModOrAdmin(client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;
        let guildConfig = configStore.get(guildId) || {};

        if (subcommand === 'status') {
            const channelId = guildConfig.welcome_channel;
            const message = guildConfig.welcome_message || "Welcome to the server, {member.mention}!";
            
            const channel = channelId ? `<#${channelId}>` : "Not set";
            
            await interaction.reply({
                content: `**Welcome Configuration**\n**Channel:** ${channel}\n**Message:**\n${message}`,
                flags: [MessageFlags.Ephemeral]
            });

        } else if (subcommand === 'setchannel') {
            const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
            guildConfig.welcome_channel = targetChannel.id;
            configStore.set(guildId, guildConfig);
            await interaction.reply(`✅ Welcome channel has been set to ${targetChannel}.`);

        } else if (subcommand === 'setmessage') {
            const message = interaction.options.getString('message');
            guildConfig.welcome_message = message;
            configStore.set(guildId, guildConfig);

            const preview = message
                .replace(/{member.mention}/g, interaction.user.toString())
                .replace(/{member.name}/g, interaction.user.username)
                .replace(/{member.id}/g, interaction.user.id)
                .replace(/{server.name}/g, interaction.guild.name);

            await interaction.reply(`✅ Welcome message updated.\n**Preview:**\n${preview}`);

        } else if (subcommand === 'test') {
            if (!guildConfig.welcome_channel) {
                return interaction.reply({ content: "❌ Welcome channel is not set. Use `/welcome setchannel` first.", flags: [MessageFlags.Ephemeral] });
            }

            const welcomeChannel = interaction.guild.channels.cache.get(guildConfig.welcome_channel);
            if (!welcomeChannel) {
                return interaction.reply({ content: "❌ Configured welcome channel not found.", flags: [MessageFlags.Ephemeral] });
            }

            const welcomeMsg = guildConfig.welcome_message || "Welcome to the server, {member.mention}!";
            const formattedMsg = welcomeMsg
                .replace(/{member.mention}/g, interaction.user.toString())
                .replace(/{member.name}/g, interaction.user.username)
                .replace(/{member.id}/g, interaction.user.id)
                .replace(/{server.name}/g, interaction.guild.name);

            try {
                await welcomeChannel.send(`**[TEST MESSAGE]**\n${formattedMsg}`);
                await interaction.reply(`✅ Test message sent to ${welcomeChannel}.`);
            } catch (error) {
                await interaction.reply(`⚠️ Failed to send test message: ${error.message}`);
            }
        }
    },
};