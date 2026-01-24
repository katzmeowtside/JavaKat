const { JsonStore } = require('../storage/json_store');
const { logError, logInfo } = require('../logging/file_logger');

const configStore = new JsonStore('server_configs.json');

function startVerificationLoop(client) {
    // Run every minute (60000 ms)
    setInterval(async () => {
        try {
            await checkVerification(client);
        } catch (error) {
            logError(error, "Error in verification loop");
        }
    }, 60000);
}

async function checkVerification(client) {
    const guilds = client.guilds.cache.values();

    for (const guild of guilds) {
        const guildConfig = configStore.get(guild.id);
        if (!guildConfig || !guildConfig.verification_enabled) continue;

        const gracePeriodMinutes = guildConfig.verification_grace_period || 15;
        const gracePeriodMs = gracePeriodMinutes * 60 * 1000;
        const now = Date.now();

        try {
            // Need to fetch members to ensure we have them all? 
            // guild.members.cache might be incomplete. 
            // Fetching all members every minute is heavy. 
            // Usually intents ensure cache is reasonably up to date for online/active members.
            // For checking ALL unverified, we might need to fetch, but let's stick to cache + occasional fetch 
            // or just rely on cache for now to avoid rate limits.
            
            // To do it properly for moderation bots:
            // await guild.members.fetch(); 
            
            // We'll iterate over the cache for efficiency.
            for (const member of guild.members.cache.values()) {
                if (member.user.bot) continue;

                // Check roles. Everyone has @everyone. So roles.cache.size === 1 implies no other roles.
                if (member.roles.cache.size > 1) continue;

                if (!member.joinedTimestamp) continue;

                if (now - member.joinedTimestamp > gracePeriodMs) {
                    try {
                        await member.kick("Failed to verify in time.");
                        logInfo(`Kicked unverified member ${member.user.tag} from ${guild.name}.`);
                    } catch (error) {
                        logError(error, `Failed to kick ${member.user.tag} in ${guild.name}`);
                    }
                }
            }
        } catch (error) {
            logError(error, `Error checking verification for guild ${guild.id}`);
        }
    }
}

module.exports = {
    startVerificationLoop
};
