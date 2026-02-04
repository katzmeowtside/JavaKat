const { 
    SlashCommandBuilder, 
    PermissionFlagsBits, 
    MessageFlags, 
    ChannelType,
    EmbedBuilder
} = require('discord.js');

// Services & Helpers
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');
const { sendLog, sendErrorLog } = require('../../services/logging/logger');
const { logError } = require('../../services/logging/file_logger');
const { setSticky, removeSticky, hasSticky } = require('../../services/mod/sticky_service');
const { checkPaywall } = require('../../services/permissions/paywall');
const { JsonStore } = require('../../services/storage/json_store');
const { standardRrStore } = require('../../services/reactrole/standard_handler');


// Stores
const configStore = new JsonStore('server_configs.json');
const postStore = new JsonStore('editable_posts.json');
const premiumStore = new JsonStore('premium_users.json');
const botSettings = new JsonStore('bot_settings.json');

// Billing Client removed
// const billingClient = new CloudBillingClient();

// Constants
const PERSONALITIES = {
    "default": "The standard KatBot personality: helpful, artistic, and slightly mysterious.",
    "glitch": "More erratic, focused on digital decay and aesthetic errors. Uses more tech-jargon.",
    "aloof": "Cold, distant, and extremely efficient. Minimalist responses.",
    "mystic": "Focuses on symbolism, tarot, and cryptic wisdom.",
    "cat": "Maximum meowing. Very feline-centric perspective."
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('admin')
        .setDescription('Administration, moderation, and configuration commands.')
        // --- MODERATION ---
        .addSubcommand(sub => 
            sub.setName('ban').setDescription('Ban a user.')
               .addUserOption(o => o.setName('user').setDescription('User to ban').setRequired(true))
               .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false))
               .addBooleanOption(o => o.setName('delete_messages').setDescription('Delete msgs from last 7 days?').setRequired(false))
        )
        .addSubcommand(sub => 
            sub.setName('kick').setDescription('Kick a user.')
               .addUserOption(o => o.setName('user').setDescription('User to kick').setRequired(true))
               .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false))
        )
        .addSubcommand(sub => 
            sub.setName('timeout').setDescription('Timeout a user.')
               .addUserOption(o => o.setName('user').setDescription('User to timeout').setRequired(true))
               .addIntegerOption(o => o.setName('duration').setDescription('Minutes').setRequired(true))
               .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false))
        )
        .addSubcommand(sub => 
            sub.setName('purge').setDescription('Delete messages.')
               .addIntegerOption(o => o.setName('amount').setDescription('Amount (max 100)').setRequired(true))
        )
        .addSubcommand(sub => 
            sub.setName('nuke').setDescription('Nuke messages from a specific user.')
               .addUserOption(o => o.setName('user').setDescription('User to nuke').setRequired(true))
               .addIntegerOption(o => o.setName('amount').setDescription('Scan depth (default 100)').setRequired(false))
        )
        .addSubcommand(sub => 
            sub.setName('dm').setDescription('DM a user.')
               .addUserOption(o => o.setName('target_user').setDescription('User').setRequired(true))
               .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true))
        )
        // --- CONFIGURATION ---
        .addSubcommand(sub => 
            sub.setName('logchannel').setDescription('Set logging channel.')
               .addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText).setRequired(false))
        )
        .addSubcommandGroup(group => 
            group.setName('welcome').setDescription('Welcome settings.')
                .addSubcommand(sub => sub.setName('setchannel').setDescription('Set welcome channel.')
                    .addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText).setRequired(false)))
                .addSubcommand(sub => sub.setName('setmessage').setDescription('Set welcome message (leave blank for modal).')
                    .addStringOption(o => o.setName('message').setDescription('Message with placeholders').setRequired(false)))
                .addSubcommand(sub => sub.setName('test').setDescription('Test welcome message.'))
                .addSubcommand(sub => sub.setName('reset').setDescription('Reset welcome message and channel to defaults.'))
        )
        .addSubcommandGroup(group => 
            group.setName('verification').setDescription('Verification settings.')
                .addSubcommand(sub => sub.setName('enable').setDescription('Enable auto-kick.')
                    .addIntegerOption(o => o.setName('grace_period').setDescription('Minutes').setRequired(false)))
                .addSubcommand(sub => sub.setName('disable').setDescription('Disable auto-kick.'))
                .addSubcommand(sub => sub.setName('setrole').setDescription('Set verified role for captcha.')
                    .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true)))
                .addSubcommand(sub => sub.setName('captcha').setDescription('Enable/Disable captcha.')
                    .addBooleanOption(o => o.setName('enabled').setDescription('Enable?').setRequired(true)))
        )
        .addSubcommandGroup(group => 
            group.setName('autorole').setDescription('Auto-role settings.')
                .addSubcommand(sub => sub.setName('set').setDescription('Set auto-role.')
                    .addRoleOption(o => o.setName('role').setDescription('Role to assign').setRequired(true)))
                .addSubcommand(sub => sub.setName('disable').setDescription('Disable auto-role.'))
        )
        .addSubcommandGroup(group => 
            group.setName('sticky').setDescription('Sticky message settings.')
                .addSubcommand(sub => sub.setName('set').setDescription('Set sticky message.')
                    .addStringOption(o => o.setName('message').setDescription('Content').setRequired(true)))
                .addSubcommand(sub => sub.setName('remove').setDescription('Remove sticky message.'))
        )
        .addSubcommandGroup(group => 
            group.setName('post').setDescription('Manage editable posts.')
                .addSubcommand(sub => sub.setName('new').setDescription('New post.')
                    .addStringOption(o => o.setName('name').setDescription('Unique ID').setRequired(true))
                    .addStringOption(o => o.setName('content').setDescription('Content').setRequired(true))
                    .addBooleanOption(o => o.setName('embed').setDescription('Use embed?').setRequired(true))
                    .addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText).setRequired(false)))
                .addSubcommand(sub => sub.setName('edit').setDescription('Edit post.')
                    .addStringOption(o => o.setName('name').setDescription('ID').setRequired(true))
                    .addStringOption(o => o.setName('new_content').setDescription('Content').setRequired(true)))
                .addSubcommand(sub => sub.setName('delete').setDescription('Delete post.')
                    .addStringOption(o => o.setName('name').setDescription('ID').setRequired(true)))
        )
        .addSubcommandGroup(group => 
            group.setName('reactionrole').setDescription('Reaction role settings.')
                .addSubcommand(sub => sub.setName('add').setDescription('Add RR.')
                    .addStringOption(o => o.setName('messageid').setDescription('Message ID/Link').setRequired(true))
                    .addRoleOption(o => o.setName('role').setDescription('Role').setRequired(true))
                    .addStringOption(o => o.setName('emoji').setDescription('Emoji').setRequired(true)))
                .addSubcommand(sub => sub.setName('remove').setDescription('Remove RR.')
                    .addStringOption(o => o.setName('messageid').setDescription('Message ID/Link').setRequired(true))
                    .addStringOption(o => o.setName('emoji').setDescription('Emoji').setRequired(true)))
        )
        .addSubcommandGroup(group => 
            group.setName('vibe').setDescription('Personality settings.')
                .addSubcommand(sub => sub.setName('status').setDescription('View status.'))
                .addSubcommand(sub => sub.setName('set').setDescription('Set preset.')
                    .addStringOption(o => o.setName('name').setDescription('Personality').setRequired(true)
                        .addChoices(...Object.keys(PERSONALITIES).map(k => ({ name: k.charAt(0).toUpperCase() + k.slice(1), value: k }))))
                )
                .addSubcommand(sub => sub.setName('custom').setDescription('Set custom prompt.')
                    .addStringOption(o => o.setName('text').setDescription('Prompt').setRequired(true)))
        )
        // --- DEV / OWNER ---
        .addSubcommandGroup(group => 
            group.setName('premium').setDescription('Manage premium users (Owner only).')
                .addSubcommand(sub => sub.setName('add').setDescription('Add user.')
                    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
                    .addStringOption(o => o.setName('role').setDescription('Tier').setRequired(true)))
                .addSubcommand(sub => sub.setName('remove').setDescription('Remove user.')
                    .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
                .addSubcommand(sub => sub.setName('list').setDescription('List users.'))
        )
        .addSubcommand(sub => 
            sub.setName('debug').setDescription('Toggle debug (Owner only).')
               .addBooleanOption(o => o.setName('state').setDescription('State').setRequired(false))
        )
        .addSubcommand(sub => sub.setName('shutdown').setDescription('Shutdown bot (Owner only).'))
        .addSubcommand(sub => sub.setName('reload').setDescription('Reload commands (Owner only).'))
        .addSubcommand(sub => sub.setName('usage').setDescription('Check API usage (Owner only).'))
        .addSubcommand(sub => sub.setName('servers').setDescription('List servers (Owner only).'))
        .addSubcommand(sub => 
            sub.setName('errorchannel').setDescription('Set error channel (Owner only).')
               .addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText).setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('say').setDescription('Bot say (Owner only).')
               .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true))
               .addBooleanOption(o => o.setName('embed').setDescription('Embed?').setRequired(false))
        ),

    async execute(interaction) {
        const isUserOwner = await isOwner(interaction.client, interaction);
        const isUserMod = await isServerModOrAdmin(interaction.client, interaction);
        const subcommand = interaction.options.getSubcommand();
        const group = interaction.options.getSubcommandGroup();

        // 1. Owner Checks for specific commands
        const ownerCommands = ['premium', 'debug', 'shutdown', 'reload', 'usage', 'servers', 'errorchannel', 'say'];
        if (ownerCommands.includes(group || subcommand)) {
            if (!isUserOwner) {
                return interaction.reply({ content: "🚫 **Access Denied**: Developer only.", flags: [MessageFlags.Ephemeral] });
            }
        } 
        // 2. Mod Checks for others
        else {
            if (!isUserMod && !isUserOwner) {
                return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
            }
        }

        // --- HANDLERS ---
        
        // --- MODERATION ---
        if (subcommand === 'ban') {
            const user = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const deleteMessages = interaction.options.getBoolean('delete_messages') || false;
            
            const member = await interaction.guild.members.fetch(user.id).catch(() => null);
            if (member && !member.bannable) return interaction.reply({ content: "❌ Cannot ban this user (higher role or admin).", flags: [MessageFlags.Ephemeral] });

            try {
                await interaction.guild.members.ban(user, { reason, deleteMessageSeconds: deleteMessages ? 604800 : 0 });
                await interaction.reply(`🔨 **Banned** ${user.tag} for: ${reason}`);
                await sendLog(interaction.client, interaction.guild.id, `🔨 **Ban**: ${interaction.user} banned ${user.tag}. Reason: ${reason}`);
            } catch (e) {
                logError(e, `Ban Error`);
                await interaction.reply({ content: `❌ Failed to ban ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (subcommand === 'kick') {
            const user = interaction.options.getUser('user');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await interaction.guild.members.fetch(user.id).catch(() => null);

            if (!member) return interaction.reply({ content: "User not in server.", flags: [MessageFlags.Ephemeral] });
            if (!member.kickable) return interaction.reply({ content: "❌ Cannot kick this user.", flags: [MessageFlags.Ephemeral] });

            try {
                await member.kick(reason);
                await interaction.reply(`👢 **Kicked** ${user.tag}. Reason: ${reason}`);
                await sendLog(interaction.client, interaction.guild.id, `👢 **Kick**: ${interaction.user} kicked ${user.tag}. Reason: ${reason}`);
            } catch (e) {
                logError(e, `Kick Error`);
                await interaction.reply({ content: `❌ Failed to kick ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (subcommand === 'timeout') {
            const user = interaction.options.getUser('user');
            const duration = interaction.options.getInteger('duration');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = await interaction.guild.members.fetch(user.id).catch(() => null);

            if (!member) return interaction.reply({ content: "User not in server.", flags: [MessageFlags.Ephemeral] });
            if (!member.moderatable) return interaction.reply({ content: "❌ Cannot timeout this user.", flags: [MessageFlags.Ephemeral] });

            try {
                await member.timeout(duration * 60 * 1000, reason);
                await interaction.reply(`🔇 **Timed out** ${user.tag} for ${duration}m. Reason: ${reason}`);
                await sendLog(interaction.client, interaction.guild.id, `🔇 **Timeout**: ${interaction.user} timed out ${user.tag}.`);
            } catch (e) {
                logError(e, `Timeout Error`);
                await interaction.reply({ content: `❌ Failed to timeout ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (subcommand === 'purge') {
            const amount = Math.min(interaction.options.getInteger('amount'), 100);
            if (!interaction.channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.ManageMessages)) {
                return interaction.reply({ content: "Missing permissions.", flags: [MessageFlags.Ephemeral] });
            }
            await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
            try {
                const deleted = await interaction.channel.bulkDelete(amount, true);
                await interaction.editReply(`🧹 Purged ${deleted.size} messages.`);
                await sendLog(interaction.client, interaction.guild.id, `🧹 **Purge**: ${interaction.user} purged ${deleted.size} messages in ${interaction.channel}.`);
            } catch (e) {
                await interaction.editReply('❌ Purge failed.');
            }
        }
        else if (subcommand === 'nuke') {
            const user = interaction.options.getUser('user');
            const amount = Math.min(interaction.options.getInteger('amount') || 100, 100);
            await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
            let messages = await interaction.channel.messages.fetch({ limit: amount });
            messages = messages.filter(m => m.author.id === user.id);
            if (messages.size === 0) return interaction.editReply('No recent messages found from user.');
            try {
                const deleted = await interaction.channel.bulkDelete(messages, true);
                await interaction.editReply(`💥 Nuked ${deleted.size} messages from ${user.tag}.`);
                await sendLog(interaction.client, interaction.guild.id, `💥 **Nuke**: ${interaction.user} nuked ${deleted.size} msgs from ${user.tag}.`);
            } catch (e) {
                await interaction.editReply('❌ Nuke failed.');
            }
        }
        else if (subcommand === 'dm') {
            const target = interaction.options.getUser('target_user');
            const msg = interaction.options.getString('message');
            try {
                await target.send(msg);
                await interaction.reply({ content: `✅ DM sent to ${target.tag}.`, flags: [MessageFlags.Ephemeral] });
            } catch (e) {
                await interaction.reply({ content: `❌ Failed to DM ${target.tag}.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (subcommand === 'logchannel') {
            const channel = interaction.options.getChannel('channel') || interaction.channel;
            const guildId = interaction.guild.id;
            const conf = configStore.get(guildId) || {};
            conf.logging_channel = channel.id;
            configStore.set(guildId, conf);
            await interaction.reply(`✅ Logging channel set to ${channel}.`);
        }

        // --- GROUPS ---
        
        else if (group === 'welcome') {
            const guildId = interaction.guild.id;
            let conf = configStore.get(guildId) || {};
            if (subcommand === 'setchannel') {
                const channel = interaction.options.getChannel('channel') || interaction.channel;
                conf.welcome_channel = channel.id;
                configStore.set(guildId, conf);
                await interaction.reply(`✅ Welcome channel set to ${channel}.`);
            } else if (subcommand === 'setmessage') {
                const messageInput = interaction.options.getString('message');
                if (messageInput) {
                    conf.welcome_message = messageInput;
                    configStore.set(guildId, conf);
                    await interaction.reply(`✅ Welcome message updated.`);
                } else {
                    // Show Modal
                    const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
                    const modal = new ModalBuilder()
                        .setCustomId('welcomeMessageModal')
                        .setTitle('Set Welcome Message');
                    
                    const input = new TextInputBuilder()
                        .setCustomId('welcomeMessageInput')
                        .setLabel('Welcome Message')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('Welcome {member.mention} to {server.name}!')
                        .setRequired(true)
                        .setValue(conf.welcome_message || "");
                    
                    modal.addComponents(new ActionRowBuilder().addComponents(input));
                    await interaction.showModal(modal);
                }
            } else if (subcommand === 'test') {
                if (!conf.welcome_channel) return interaction.reply({ content: "Channel not set.", flags: [MessageFlags.Ephemeral] });
                const channel = interaction.guild.channels.cache.get(conf.welcome_channel);
                if (!channel) return interaction.reply({ content: "Channel not found.", flags: [MessageFlags.Ephemeral] });
                const msg = (conf.welcome_message || "Welcome {member.mention}!").replace(/{member.mention}/g, interaction.user.toString()).replace(/{member.name}/g, interaction.user.username).replace(/{server.name}/g, interaction.guild.name);
                await channel.send(`**[TEST]**\n${msg}`);
                await interaction.reply(`✅ Test sent.`);
            } else if (subcommand === 'reset') {
                conf.welcome_channel = null;
                conf.welcome_message = null;
                configStore.set(guildId, conf);
                await interaction.reply(`🔄 Welcome settings have been reset to defaults.`);
            }
        }
        else if (group === 'verification') {
            const guildId = interaction.guild.id;
            let conf = configStore.get(guildId) || {};
            if (subcommand === 'enable') {
                conf.verification_enabled = true;
                conf.verification_grace_period = interaction.options.getInteger('grace_period') || 15;
                configStore.set(guildId, conf);
                await interaction.reply(`✅ Verification enabled.`);
            } else if (subcommand === 'disable') {
                conf.verification_enabled = false;
                configStore.set(guildId, conf);
                await interaction.reply(`✅ Verification disabled.`);
            } else if (subcommand === 'setrole') {
                const role = interaction.options.getRole('role');
                conf.verified_role_id = role.id;
                configStore.set(guildId, conf);
                await interaction.reply(`✅ Verified role set to ${role}.`);
            } else if (subcommand === 'captcha') {
                const enabled = interaction.options.getBoolean('enabled');
                conf.captcha_enabled = enabled;
                configStore.set(guildId, conf);
                await interaction.reply(`✅ Captcha ${enabled ? 'enabled' : 'disabled'}.`);
            }
        }
        else if (group === 'autorole') {
            const guildId = interaction.guild.id;
            let conf = configStore.get(guildId) || {};
            if (subcommand === 'set') {
                const role = interaction.options.getRole('role');
                conf.autorole_enabled = true;
                conf.autorole_id = role.id;
                configStore.set(guildId, conf);
                await interaction.reply(`✅ Auto-role set to ${role}.`);
            } else if (subcommand === 'disable') {
                conf.autorole_enabled = false;
                configStore.set(guildId, conf);
                await interaction.reply(`✅ Auto-role disabled.`);
            }
        }
        else if (group === 'sticky') {
            if (subcommand === 'set') {
                setSticky(interaction.channel.id, interaction.options.getString('message'));
                await interaction.reply({ content: `✅ Sticky message set.`, flags: [MessageFlags.Ephemeral] });
            } else {
                if (!hasSticky(interaction.channel.id)) return interaction.reply({ content: "No sticky message.", flags: [MessageFlags.Ephemeral] });
                removeSticky(interaction.channel.id);
                await interaction.reply({ content: `✅ Sticky message removed.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (group === 'post') {
            const name = interaction.options.getString('name');
            if (subcommand === 'new') {
                if (postStore.get(name)) return interaction.reply({ content: "Name taken.", flags: [MessageFlags.Ephemeral] });
                const channel = interaction.options.getChannel('channel') || interaction.channel;
                const content = interaction.options.getString('content');
                const embed = interaction.options.getBoolean('embed');
                let msg;
                try { 
                    if (embed) msg = await channel.send({ embeds: [new EmbedBuilder().setDescription(content).setColor(0x00AE86)] });
                    else msg = await channel.send(content);
                    postStore.set(name, { messageId: msg.id, channelId: channel.id, isEmbed: embed });
                    await interaction.reply({ content: `✅ Post '${name}' created.`, flags: [MessageFlags.Ephemeral] });
                } catch (e) { await interaction.reply({ content: "Failed to post.", flags: [MessageFlags.Ephemeral] }); }
            } else if (subcommand === 'edit') {
                const post = postStore.get(name);
                if (!post) return interaction.reply({ content: "Not found.", flags: [MessageFlags.Ephemeral] });
                try {
                    const ch = await interaction.client.channels.fetch(post.channelId);
                    const msg = await ch.messages.fetch(post.messageId);
                    const newContent = interaction.options.getString('new_content');
                    if (post.isEmbed) await msg.edit({ embeds: [new EmbedBuilder().setDescription(newContent).setColor(0x00AE86)] });
                    else await msg.edit(newContent);
                    await interaction.reply({ content: `✅ Post updated.`, flags: [MessageFlags.Ephemeral] });
                } catch (e) { await interaction.reply({ content: "Failed to edit.", flags: [MessageFlags.Ephemeral] }); }
            } else if (subcommand === 'delete') {
                const post = postStore.get(name);
                if (!post) return interaction.reply({ content: "Not found.", flags: [MessageFlags.Ephemeral] });
                try {
                    const ch = await interaction.client.channels.fetch(post.channelId);
                    const msg = await ch.messages.fetch(post.messageId);
                    await msg.delete();
                } catch (e) {} // ignore
                postStore.delete(name);
                await interaction.reply({ content: `✅ Post deleted.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (group === 'reactionrole') {
            let msgId = interaction.options.getString('messageid');
            if (msgId.includes('/')) msgId = msgId.split('/').pop();
            let msg;
            try { msg = await interaction.channel.messages.fetch(msgId); } catch(e) { return interaction.reply({ content: "Msg not found.", flags: [MessageFlags.Ephemeral] }); }
            const key = String(msgId);
            let conf = standardRrStore.get(key) || { guild: interaction.guild.id, channel: interaction.channel.id, message: msgId, reactions: [] };
            
            if (subcommand === 'add') {
                const role = interaction.options.getRole('role');
                const emoji = interaction.options.getString('emoji');
                if (conf.reactions.some(r => r.emoji === emoji)) return interaction.reply({ content: "Exists.", flags: [MessageFlags.Ephemeral] });
                try { await msg.react(emoji); } catch(e) { return interaction.reply({ content: "Cannot react.", flags: [MessageFlags.Ephemeral] }); }
                conf.reactions.push({ emoji, role: role.id });
                standardRrStore.set(key, conf);
                await interaction.reply({ content: `✅ Added RR.`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'remove') {
                const emoji = interaction.options.getString('emoji');
                conf.reactions = conf.reactions.filter(r => r.emoji !== emoji);
                if (conf.reactions.length === 0) standardRrStore.delete(key);
                else standardRrStore.set(key, conf);
                // Try to remove bot reaction
                 try { 
                     const r = msg.reactions.cache.get(emoji) || msg.reactions.cache.find(r => r.emoji.name === emoji || r.emoji.toString() === emoji);
                     if(r) await r.users.remove(interaction.client.user.id);
                 } catch(e) {}
                await interaction.reply({ content: `✅ Removed RR.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (group === 'vibe') {
            const guildId = interaction.guild.id;
            let conf = configStore.get(guildId) || {};
            if (subcommand === 'status') {
                const p = conf.personality || "default";
                const d = PERSONALITIES[p] || "Custom.";
                await interaction.reply({ content: `🎭 **${p}**: ${d}`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'set') {
                conf.personality = interaction.options.getString('name');
                conf.custom_prompt = null;
                configStore.set(guildId, conf);
                await interaction.reply({ content: `✅ Personality set.`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'custom') {
                const [allowed] = await checkPaywall(interaction, "detailed_prompts");
                if (!allowed) return interaction.reply({ content: "🛑 Premium only.", flags: [MessageFlags.Ephemeral] });
                conf.personality = "custom";
                conf.custom_prompt = interaction.options.getString('text');
                configStore.set(guildId, conf);
                await interaction.reply({ content: `✅ Custom prompt set.`, flags: [MessageFlags.Ephemeral] });
            }
        }
        else if (group === 'premium') {
            if (subcommand === 'add') {
                const u = interaction.options.getUser('user');
                const r = interaction.options.getString('role');
                premiumStore.set(u.id, { tier: r, added_at: Date.now(), added_by: interaction.user.id });
                await interaction.reply({ content: `✅ Added ${u.tag} as ${r}.`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'remove') {
                const u = interaction.options.getUser('user');
                if (!premiumStore.get(u.id)) return interaction.reply({ content: "Not found.", flags: [MessageFlags.Ephemeral] });
                premiumStore.delete(u.id);
                await interaction.reply({ content: `✅ Removed ${u.tag}.`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'list') {
                const list = Object.entries(premiumStore.all()).map(([id, d]) => `<@${id}>: ${d.tier}`).join('\n') || "None.";
                await interaction.reply({ content: `**Premium:**\n${list}`, flags: [MessageFlags.Ephemeral] });
            }
        }

        // --- OWNER COMMANDS ---
        else if (subcommand === 'debug') {
            const state = interaction.options.getBoolean('state');
            const set = botSettings.get('config') || { debug: false };
            if (state === null) return interaction.reply({ content: `Debug: ${set.debug}`, flags: [MessageFlags.Ephemeral] });
            set.debug = state;
            botSettings.set('config', set);
            interaction.client.debugMode = state;
            await interaction.reply({ content: `Debug set to ${state}.`, flags: [MessageFlags.Ephemeral] });
        }
        else if (subcommand === 'shutdown') {
            await interaction.reply("Shutting down.");
            process.exit(0);
        }
        else if (subcommand === 'reload') {
            // Simplified reload logic
             const fs = require('fs');
             const path = require('path');
             interaction.client.commands.clear();
             const getFiles = (dir) => {
                 let res = [];
                 fs.readdirSync(dir).forEach(file => {
                     const f = path.join(dir, file);
                     if (fs.statSync(f).isDirectory()) res = res.concat(getFiles(f));
                     else if (file.endsWith('.js')) res.push(f);
                 });
                 return res;
             };
             try {
                 const files = getFiles(path.join(__dirname, '..', '..', 'commands'));
                 files.forEach(f => {
                     delete require.cache[require.resolve(f)];
                     const c = require(f);
                     if (c.data && c.execute) interaction.client.commands.set(c.data.name, c);
                 });
                 await interaction.reply({ content: `✅ Reloaded.`, flags: [MessageFlags.Ephemeral] });
             } catch(e) { await interaction.reply({ content: `Error: ${e.message}`, flags: [MessageFlags.Ephemeral] }); }
        }
        else if (subcommand === 'usage') {
             await interaction.reply({ content: "Billing info check disabled.", flags: [MessageFlags.Ephemeral] });
        }
        else if (subcommand === 'servers') {
            const list = interaction.client.guilds.cache.map(g => `${g.name} (${g.memberCount})`).join('\n') || "None";
            await interaction.reply({ content: `Servers:\n${list}`, flags: [MessageFlags.Ephemeral] });
        }
        else if (subcommand === 'errorchannel') {
            const ch = interaction.options.getChannel('channel') || interaction.channel;
            const set = botSettings.get('config') || {};
            set.error_log_channel = ch.id;
            botSettings.set('config', set);
            await interaction.reply({ content: `Error channel set to ${ch}.`, flags: [MessageFlags.Ephemeral] });
        }
        else if (subcommand === 'say') {
            const message = interaction.options.getString('message');
            const embed = interaction.options.getBoolean('embed') || false;
            try {
                if (embed) await interaction.channel.send({ embeds: [new EmbedBuilder().setDescription(message).setColor(0x9b59b6)] });
                else await interaction.channel.send(message);
                await interaction.reply({ content: "Sent.", flags: [MessageFlags.Ephemeral] });
            } catch(e) { await interaction.reply({ content: "Failed.", flags: [MessageFlags.Ephemeral] }); }
        }
    }
};