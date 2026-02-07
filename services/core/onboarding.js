const { PermissionFlagsBits } = require('discord.js');
const { logError, logInfo } = require('../logging/file_logger');

async function handleGuildCreate(guild) {
    logInfo(`Joined new guild: ${guild.name} (${guild.id})`, 'Onboarding');

    let channel = guild.systemChannel;
    
    // If no system channel, try to find a general text channel
    if (!channel) {
        channel = guild.channels.cache.find(c => 
            c.type === 0 && // GuildText
            c.permissionsFor(guild.members.me).has(PermissionFlagsBits.SendMessages)
        );
    }

    if (!channel) return;

    const welcomeEmbed = {
        color: 0x9b59b6, // Purple-ish
        title: "✨ I am connected. KatBot is online.",
        description: "Greetings. I am KatBot, an AI-powered entity for art, conversation, and moderation.\n\n" +
                     "**Getting Started:**\n" +
                     "• **/setlogchannel**: Configure where I log moderation events.\n" +
                     "• **/welcome**: Set up a welcome message for new members.\n" +
                     "• **/inspire**: Request a creative prompt.\n" +
                     "• **/art generate**: Create imagery (if you have the credentials).\n\n" +
                     "For a full list of protocols, execute **/help**.\n\n" +
                     "🐱 **Don't let the kitty starve!** Support the dev & keep the servers running:\n" +
                     "[CashApp](https://cash.app/$katzmeowtside) or [Venmo](https://www.venmo.com/u/tr4sh0raclek4t) *(Include username for premium unlocking!)*",
        footer: {
            text: "System Online"
        }
    };

    try {
        await channel.send({ embeds: [welcomeEmbed] });
    } catch (error) {
        logError(error, `Failed to send onboarding message in guild ${guild.id}`);
    }
}

module.exports = { handleGuildCreate };