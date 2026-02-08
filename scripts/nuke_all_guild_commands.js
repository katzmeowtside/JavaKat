const { REST, Routes, Client, GatewayIntentBits } = require('discord.js');
require('dotenv').config();

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;

if (!token || !clientId) {
    console.error("Missing DISCORD_TOKEN or CLIENT_ID in .env");
    process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(token);
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('clientReady', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    const guilds = await client.guilds.fetch();
    console.log(`Found ${guilds.size} guilds. Clearing guild-specific commands...`);

    for (const [id, oauthGuild] of guilds) {
        console.log(`Processing guild: ${oauthGuild.name} (${id})`);
        try {
            await rest.put(Routes.applicationGuildCommands(clientId, id), { body: [] });
            console.log(`  > ✅ Successfully cleared guild commands.`);
        } catch (e) {
            console.error(`  > ❌ Failed to clear commands: ${e.message}`);
        }
    }
    console.log("Finished nuking guild commands.");
    process.exit(0);
});

client.login(token);
