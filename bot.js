const fs = require('fs');
const path = require('path');
const { logError, logInfo, logWarn, getRecentErrors } = require('./services/logging/file_logger');

// --- Process Listeners for Structured Logging ---
process.on('warning', (warning) => {
    logWarn(warning, `Node.js Warning: ${warning.name}`);
});

process.on('uncaughtException', (error) => {
    logError(error, 'Uncaught Exception');
    // Give time to flush logs
    setTimeout(() => process.exit(1), 1000);
});

process.on('unhandledRejection', (reason, promise) => {
    logError(reason, 'Unhandled Rejection');
});
// -------------------------------------------------

const { Client, GatewayIntentBits, Collection, MessageFlags, Partials, ActivityType } = require('discord.js');
require('dotenv').config();

// --- Voice Components (Migrated from PodKats) ---
const TranscriptBuffer = require('./services/voice/TranscriptBuffer');
const DeepgramStreamingHandler = require('./services/voice/DeepgramStreamingHandler');
const VoiceManager = require('./services/voice/VoiceManager');

// --- Services Imports ---
const { genAITextClient, /* checkRateLimit, getRemainingWaitTime */ } = require('./services/Google/client');
const axios = require('axios');
const { getSystemPrompt } = require('./services/ai/system_prompt');
const {
    get_creator_id,
    get_text_model,
    get_temperature,
    get_max_completion_tokens,
    get_max_turns
} = require('./services/ai/engine');
const { MemoryStore } = require('./services/ai/memory_store');
const vectorMemory = require('./services/ai/vector_memory');
const ambientMemory = require('./services/ai/ambient_memory');
const { convoKey, stripBotMentions, pickMeow, buildUserContent } = require('./services/ai/prompt_builder');
const { sendLargeMessageService } = require('./services/discord_utils');
const { checkPaywall, recordUsage, getUserCapabilities } = require('./services/permissions/paywall');
const { handleReactRoleInteraction } = require('./services/reactrole/interaction_handler');
const { handleReactionAdd, handleReactionRemove } = require('./services/reactrole/standard_handler');
const { 
    handleMessageDelete, 
    handleMessageUpdate, 
    handleGuildMemberAdd, 
    handleGuildMemberRemove, 
    handleGuildBanAdd, 
    handleGuildBanRemove, 
    handleChannelPinsUpdate, 
    handleGuildMemberUpdate 
} = require('./services/logging/logger');
const { handleWelcomeMemberAdd } = require('./services/mod/welcome_service');
const { handleAutoRole } = require('./services/mod/autorole_service');
const { startVerificationLoop } = require('./services/mod/verification_service');
const { handleStickyMessage } = require('./services/mod/sticky_service');
const { handleGuildCreate } = require('./services/core/onboarding');
const { sendErrorLog } = require('./services/logging/logger');
const { JsonStore } = require('./services/storage/json_store');
const { getCaptcha, deleteCaptcha } = require('./services/security/captcha_store');
const NarrationService = require('./services/dev/narration_service');

// --- Config ---
const config = JSON.parse(fs.readFileSync('config/bot_config.json', 'utf8'));
const settingsDb = new JsonStore('bot_settings.json');
const configStore = new JsonStore('server_configs.json');

// --- Global AI Configuration from Engine ---
const CREATOR_ID = get_creator_id();
const TEXT_MODEL = get_text_model();
const TEMPERATURE = get_temperature();
const MAX_COMPLETION_TOKENS = get_max_completion_tokens();
const MAX_TURNS = get_max_turns(); // Max messages in history

// --- Intents ---
const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates,
];

const client = new Client({
    intents,
    partials: [Partials.Channel, Partials.Message, Partials.Reaction] 
});

const transcriptBuffer = new TranscriptBuffer(30);
const stt = new DeepgramStreamingHandler(process.env.DEEPGRAM_API_KEY);
const voiceManager = new VoiceManager(client, stt, transcriptBuffer);

client.voiceManager = voiceManager;
client.transcriptBuffer = transcriptBuffer;
client.commands = new Collection();
client.history = new Map();
client.mockingState = new Map(); // Stores { userId: expirationTimestamp }
const history = client.history;

// Load Commands
const commandsPath = path.join(__dirname, 'commands');

function loadCommandsRecursively(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            loadCommandsRecursively(filePath);
        } else if (file.endsWith('.js')) {
            const command = require(filePath);
            if ('data' in command && 'execute' in command) {
                // Determine category from the parent directory name inside 'commands/'
                const relativePath = path.relative(commandsPath, filePath);
                const category = relativePath.split(path.sep)[0];
                command.category = category;
                client.commands.set(command.data.name, command);
            } else {
                logWarn(`The command at ${filePath} is missing a required "data" or "execute" property.`, 'Command Loader');
            }
        }
    }
}

loadCommandsRecursively(commandsPath);

// --- AI Response Logic ---
client.generateAIResponse = async function(message, contentText, imageUrls, convoHistory, isCreator, guildIdStr, voiceOnly = false) {
    if (!genAITextClient) {
        await message.reply("My AI brain is missing! (API Key not configured)");
        return;
    }

    /*
    // Rate Limit Check (Free Tier - Commented out for GC Credits)
    const rateStatus = checkRateLimit();
    if (!rateStatus.allowed) {
        logWarn(`Throttling user ${message.author.tag}. Wait: ${rateStatus.waitTime}s`, 'Rate Limit');
        await message.reply(`*hisses* You're talking too fast! Rate limits reached. Try again in about **${rateStatus.waitTime}** seconds.`);
        return; 
    }
    */

    await message.channel.sendTyping();

    // Add user message to history (internal storage style)
    const userContent = buildUserContent(contentText, imageUrls);
    convoHistory.push({ role: "user", content: userContent });
    ambientMemory.recordMessage(message.author.id);

    // Trim history
    if (convoHistory.length > MAX_TURNS * 2) {
        convoHistory.splice(0, convoHistory.length - (MAX_TURNS * 2));
    }

        try {
            // Semantic Memory Retrieval
            let vectorContext = "";
            try {
                const vectorMemories = await vectorMemory.search(contentText, 3, { userId: message.author.id, guildId: guildIdStr });
                if (vectorMemories.length > 0) {
                    const { DateTime } = require('luxon');
                    const sanitize = (val) => val
                        .replace(/```[\s\S]*?```/g, "") // Strip triple backtick blocks
                        .replace(/`/g, "")             // Remove inline backticks
                        .replace(/^\s+/gm, "")         // Remove leading indentation
                        .trim();

                    const sanitizedMems = vectorMemories
                        .map(m => {
                            const text = sanitize(m.text);
                            const timeAgo = m.metadata?.timestamp ? DateTime.fromISO(m.metadata.timestamp).toRelative() : 'some time ago';
                            return text.length > 0 ? `- (Recorded ${timeAgo}): ${text}` : null;
                        })
                        .filter(t => t !== null);

                    if (sanitizedMems.length > 0) {
                        vectorContext = "\n\n### RELEVANT MEMORIES (SEMANTIC) ###\n" + 
                                        sanitizedMems.join('\n');
                    }
                }
            } catch (err) {
                logWarn(err, "Vector Memory Search Failed");
            }

            // Ambient Memory Retrieval
            let ambientContext = "";
            try {
                const ambientResults = await ambientMemory.search(contentText, message.author.id, guildIdStr, 5);
                if (ambientResults.length > 0) {
                    const { DateTime } = require('luxon');
                    const lines = ambientResults.map(s => {
                        const strength = s.weight >= 0.7 ? 'strong' : s.weight >= 0.4 ? 'moderate' : 'faint';
                        const timeAgo = DateTime.fromISO(s.createdAt).toRelative() || 'recently';
                        return `- [${strength}] (Observed ${timeAgo}): ${s.text}`;
                    });
                    ambientContext = "\n\n### AMBIENT CONTEXT (passively observed) ###\n" +
                                     "These are things you've passively noticed about this user. Use them naturally — don't quote them directly.\n" +
                                     lines.join('\n');
                }
            } catch (err) {
                logWarn(err, "Ambient Memory Search Failed");
            }

            let systemPrompt = await getSystemPrompt(message.author.id, message.member, isCreator, vectorContext, ambientContext);
            
            if (message.client.debugMode) {
                const errors = getRecentErrors();
                if (errors.length > 0) {
                    systemPrompt += "\n\n[SYSTEM DEBUG MODE ENABLED]\nRecent Errors:\n" + 
                        errors.map(e => `- ${e.timestamp}: ${e.context} (${e.error})`).join('\n');
                } else {
                    systemPrompt += "\n\n[SYSTEM DEBUG MODE ENABLED]\nNo recent errors.";
                }
            }
            
            // Prepare Gemini History for @google/genai
            const historyForGemini = [];
            const previousTurns = convoHistory.slice(0, convoHistory.length - 1);
            
            for (const msg of previousTurns) {
                let textPart = "";
                if (typeof msg.content === 'string') {
                    textPart = msg.content;
                } else if (Array.isArray(msg.content)) {
                    textPart = msg.content
                        .filter(c => c.type === 'text')
                        .map(c => c.text)
                        .join("\n");
                }
                
                if (textPart) {
                    const role = msg.role === 'assistant' ? 'model' : 'user';
                    historyForGemini.push({ role, parts: [{ text: textPart }] });
                }
            }
    
            // Prepare Current Message Parts
            const currentParts = [{ text: contentText }];
            
            if (imageUrls && imageUrls.length > 0) {
                for (const url of imageUrls) {
                    try {
                        const imageResp = await axios.get(url, { responseType: 'arraybuffer' });
                        const base64Data = Buffer.from(imageResp.data).toString('base64');
                        const mimeType = imageResp.headers['content-type'] || 'image/png';
                        
                        currentParts.push({
                            inlineData: {
                                data: base64Data,
                                mimeType: mimeType
                            }
                        });
                    } catch (err) {
                        logError(err, "Failed to fetch image for AI");
                    }
                }
            }
    
            // Using @google/genai SDK with Text Client
            const chat = genAITextClient.chats.create({
                model: TEXT_MODEL,
                config: {
                    systemInstruction: systemPrompt,
                    maxOutputTokens: MAX_COMPLETION_TOKENS,
                    temperature: TEMPERATURE,
                },
                history: historyForGemini,
            });
    
            // Retry logic for transient errors (503, 504)
            let result;
            let attempts = 0;
            const maxAttempts = 3;
    
            while (attempts < maxAttempts) {
                try {
                    result = await chat.sendMessage({ message: currentParts });
                    break; 
                } catch (err) {
                    attempts++;
                    const isTransient = (err.status === 503 || err.status === 504 || err.message?.includes("503") || err.message?.includes("504"));
                    if (isTransient && attempts < maxAttempts) {
                        const wait = attempts * 2000;
                        logWarn(`Attempt ${attempts} failed (Status: ${err.status}). Retrying in ${wait}ms...`, 'AI RETRY');
                        await new Promise(resolve => setTimeout(resolve, wait));
                        continue;
                    }
                    throw err; // Rethrow if not transient or max attempts reached
                }
            }
    
            const replyText = result.text;
    
            if (replyText) {
                // Memory Tag Processing
                const memoryMatches = replyText.match(/\[MEMORY:\s*(.*?)\]/g);
                if (memoryMatches) {
                    const memoryStore = new MemoryStore();
                    for (const match of memoryMatches) {
                        const memoryContent = match.replace(/^\[MEMORY:\s*/, "").replace(/\]$/, "").trim();
                        if (memoryContent) {
                            memoryStore.saveUserMemory(message.author.id, guildIdStr, memoryContent);
                            // Async vector save
                            vectorMemory.addMemory(memoryContent, { userId: message.author.id, guildId: guildIdStr })
                                .catch(e => logError(e, "Vector Save Error"));
                        }
                    }
                }
                
                const cleanReply = replyText.replace(/\[MEMORY:\s*(.*?)\]/g, "").trim();
    
                if (cleanReply) {
                    convoHistory.push({ role: "assistant", content: cleanReply });

                    // Ambient memory extraction (fire-and-forget)
                    if (ambientMemory.shouldExtract(message.author.id)) {
                        ambientMemory.captureFromExchange(contentText, cleanReply, message.author.id, guildIdStr)
                            .catch(e => logError(e, "Ambient Extraction Error"));
                    }

                    if (!voiceOnly) {
                        await sendLargeMessageService(message, cleanReply);
                    }

                    // --- Autonomous Voice ---
                    try {
                        if (voiceManager.connection) {
                            // Strip markdown for cleaner TTS
                            const ttsText = cleanReply.replace(/[*_`#]/g, '').trim();
                            if (ttsText) {
                                await voiceManager.speak(ttsText);
                            }
                        }
                    } catch (voiceErr) {
                        logError(voiceErr, "Autonomous Voice Error");
                    }
                    // ------------------------

                } else {
                    await message.reply(pickMeow());
                }
                
                const totalTokens = result.usageMetadata ? result.usageMetadata.totalTokenCount : 0;
                await recordUsage(message.author.id, "text_generation", totalTokens);
            } else {
                await message.reply(pickMeow());
            }
    
        } catch (error) {
            // Handle Rate Limit Errors Gracefully
            if (error.status === 429 || (error.message && error.message.includes("429"))) {
                 // const waitTime = getRemainingWaitTime() || 60;
                 logWarn(`429 received from Google API.`, 'RATE LIMIT');
                 await message.reply(`My brain is overheated (API Rate Limit reached). Please try again in a little while.`);
                 return;
            }
    
            if (error.status === 503 || error.message?.includes("503")) {
                logWarn("503 received after retries.", "AI OVERLOAD");
                await message.react('💤'); // "Sleeping/Busy" reaction
                return;
            }
    
            const errorContext = `AI Error | User: ${message.author.tag} (${message.author.id}) | Guild: ${message.guild?.name || 'DM'} (${message.guildId})`;
            logError(error, errorContext);
            await sendErrorLog(client, error, message);
            await message.reply(`*hisses* Something went wrong with my brain... (${error.message})`);
            convoHistory.pop();
        }
    }

// --- Helper for Status ---
const updateStatus = (client) => {
    const count = client.guilds.cache.size;
    client.user.setActivity(`over ${count} servers`, { type: ActivityType.Watching });
};

client.once('clientReady', () => {
    const savedSettings = settingsDb.get('config') || { debug: false };
    client.debugMode = savedSettings.debug;
    logInfo(`Ready! Logged in as ${client.user.tag}. Debug Mode: ${client.debugMode}`);
    
    updateStatus(client);
    startVerificationLoop(client);

    // --- Ambient Memory Decay Sweep ---
    ambientMemory.runDecaySweep();
    setInterval(() => ambientMemory.runDecaySweep(), 60 * 60 * 1000);

    // --- Dev Narration Service ---
    const isDevNarrationEnabled = process.argv.includes('--enable-dev-narration') || process.argv.includes('-dn');
    if (isDevNarrationEnabled) {
        const narrationService = new NarrationService(client);
        narrationService.start();
    }
});

// Guild Join Event
client.on('guildCreate', async (guild) => {
    updateStatus(client);
    await handleGuildCreate(guild);
});

// Guild Leave Event
client.on('guildDelete', (guild) => {
    updateStatus(client);
});

// Logging Events
client.on('messageDelete', handleMessageDelete);
client.on('messageUpdate', handleMessageUpdate);
client.on('guildMemberAdd', async (member) => {
    // 1. Log the join
    await handleGuildMemberAdd(member);
    // 2. Send welcome message
    await handleWelcomeMemberAdd(member);
    // 3. Assign auto-role
    await handleAutoRole(member);
});
client.on('guildMemberRemove', handleGuildMemberRemove);
client.on('guildBanAdd', handleGuildBanAdd);
client.on('guildBanRemove', handleGuildBanRemove);
client.on('channelPinsUpdate', handleChannelPinsUpdate);
client.on('guildMemberUpdate', handleGuildMemberUpdate);

// Voice State Update for cleanup
client.on('voiceStateUpdate', (oldState, newState) => {
    // If user left a channel or moved, cleanup their active stream
    if (oldState.channelId && oldState.channelId !== newState.channelId) {
        stt.stopListening(oldState.id);
    }
});

// Reaction Role Events (Standard)
client.on('messageReactionAdd', handleReactionAdd);
client.on('messageReactionRemove', handleReactionRemove);

client.on('interactionCreate', async interaction => {
    // Handle Modal Submissions
    if (interaction.isModalSubmit()) {
        if (interaction.customId === 'captchaModal') {
            const input = interaction.fields.getTextInputValue('captchaInput');
            const stored = getCaptcha(interaction.user.id);

            if (!stored) {
                return interaction.reply({ content: '❌ Captcha expired or not found. Please try again.', flags: [MessageFlags.Ephemeral] });
            }

            if (input.toLowerCase().trim() === stored.answer.toLowerCase().trim()) {
                try {
                    const role = interaction.guild.roles.cache.get(stored.roleId);
                    if (role) {
                        await interaction.member.roles.add(role, "Captcha Verified");

                        // Remove Auto-role if configured
                        const guildConfig = configStore.get(interaction.guild.id);
                        if (guildConfig && guildConfig.autorole_id) {
                            const autoroleId = String(guildConfig.autorole_id);
                            // Fetch latest member data to avoid cache issues
                            const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => interaction.member);
                            if (member.roles.cache.has(autoroleId)) {
                                await member.roles.remove(autoroleId, "Verified - Removing Auto-role")
                                    .then(() => logInfo(`Removed auto-role ${autoroleId} from ${interaction.user.tag}`, 'Captcha'))
                                    .catch(err => logError(err, `Failed to remove auto-role ${autoroleId} from ${interaction.user.tag}`));
                            } else {
                                logInfo(`User ${interaction.user.tag} does not have auto-role ${autoroleId}`, 'Captcha');
                            }
                        }

                        await interaction.reply({ content: `✅ **Verified!** Role **${role.name}** added.`, flags: [MessageFlags.Ephemeral] });
                    } else {
                        await interaction.reply({ content: '❌ Role not found.', flags: [MessageFlags.Ephemeral] });
                    }
                } catch (error) {
                    logError(error, "Captcha Role Add Error");
                    await interaction.reply({ content: '❌ Failed to add role.', flags: [MessageFlags.Ephemeral] });
                } finally {
                    deleteCaptcha(interaction.user.id);
                }
            } else {
                await interaction.reply({ content: '❌ Incorrect code. Please try again.', flags: [MessageFlags.Ephemeral] });
            }
            return;
        }

        if (interaction.customId === 'welcomeMessageModal') {
            const message = interaction.fields.getTextInputValue('welcomeMessageInput');
            const guildId = interaction.guild.id;
            const conf = configStore.get(guildId) || {};
            conf.welcome_message = message;
            configStore.set(guildId, conf);
            await interaction.reply({ content: '✅ Welcome message updated via modal.', flags: [MessageFlags.Ephemeral] });
            return;
        }

        if (interaction.customId === 'hireDevModal') {
            logInfo(`Received hireDevModal submission from: ${interaction.user.tag}`, 'Modal');
            const devId = '1429887737053581474'; // The developer's user ID

            try {
                // Extract data from the modal safely
                const getField = (id, fallback = 'Not specified') => {
                    try {
                        return interaction.fields.getTextInputValue(id) || fallback;
                    } catch (e) {
                        return fallback;
                    }
                };

                const botName = getField('botName');
                const corePurpose = getField('corePurpose');
                const features = getField('features');
                const vibe = getField('vibe');
                const apiProvider = getField('apiProvider');
                const specialRequests = getField('specialRequests', 'None');

                logInfo(`Bot Application Data for ${botName}`, 'Modal');

                // Fetch the developer to send a DM
                const developer = await client.users.fetch(devId);
                
                const applicationEmbed = {
                    color: 0x5865F2,
                    title: 'New Custom Bot Application',
                    author: {
                        name: `${interaction.user.tag} (${interaction.user.id})`,
                        icon_url: interaction.user.displayAvatarURL(),
                    },
                    fields: [
                        { name: 'Bot Name', value: botName },
                        { name: 'Core Purpose', value: corePurpose },
                        { name: 'Requested Features', value: features },
                        { name: 'Desired Vibe', value: vibe },
                        { name: 'Preferred API Provider', value: apiProvider },
                        { name: 'Special Requests', value: specialRequests },
                    ],
                    timestamp: new Date().toISOString(),
                };

                await developer.send({ embeds: [applicationEmbed] });

                // Acknowledge the user
                await interaction.reply({ 
                    content: '✅ Your application has been sent to the developer! They will get back to you if your project is a good fit.', 
                    flags: [MessageFlags.Ephemeral] 
                });

            } catch (error) {
                logError(error, 'Failed to process hireDevModal');
                await interaction.reply({ 
                    content: '❌ There was an error submitting your application. Please try again later.', 
                    flags: [MessageFlags.Ephemeral] 
                });
            }
        }
        return; // Stop further execution if it's a modal we've handled
    }

    // Handle Button Interactions (React Roles)
    if (interaction.isButton()) {
        await handleReactRoleInteraction(interaction);
        return;
    }

    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);

    if (!command) {
        logError(`No command matching ${interaction.commandName} was found.`, 'Interaction Create');
        return;
    }

    try {
        await command.execute(interaction);
    } catch (error) {
        const errorContext = `Command: /${interaction.commandName} | User: ${interaction.user.tag} (${interaction.user.id}) | Guild: ${interaction.guild?.name || 'DM'} (${interaction.guildId})`;
        logError(error, `Command execution failed: ${errorContext}`);
        await sendErrorLog(client, error, interaction);
        
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp({ content: 'There was an error while executing this command!', flags: [MessageFlags.Ephemeral] });
        } else {
            await interaction.reply({ content: 'There was an error while executing this command!', flags: [MessageFlags.Ephemeral] });
        }
    }
});

const voiceInteractions = require('./events/voice_interactions');

client.on('messageCreate', async message => {
    // Handle sticky messages for all users (including bots, so sticky stays at bottom)
    // We don't await this to prevent delaying the bot's main response, 
    // and the service has internal locking/debouncing.
    handleStickyMessage(message).catch(err => logError(err, "Sticky Error"));

    if (message.author.bot || !client.user) {
        return;
    }

    // --- Prefix Command Handling (Migrated from PodKats) ---
    const prefix = "×";
    if (message.content.startsWith(prefix)) {
        const args = message.content.slice(prefix.length).trim().split(/ +/);
        const commandName = args.shift().toLowerCase();

        // Helper to send a message and delete it after a delay
        const ephemeralReply = async (content, delay = 5000) => {
            const msg = await message.reply(content);
            setTimeout(() => msg.delete().catch(() => {}), delay);
            return msg;
        };

        if (commandName === "j" || commandName === "join") {
            const channel = message.member?.voice.channel;
            if (channel) {
                await voiceManager.joinChannel(channel);
                return ephemeralReply("Joined voice channel. I'm listening... mrow.");
            } else {
                return ephemeralReply("Get in a voice channel first, dummy.");
            }
        }

        if (commandName === "l" || commandName === "leave") {
            voiceManager.leave();
            return ephemeralReply("Later.");
        }

        if (commandName === "r" || commandName === "respond") {
            const transcript = transcriptBuffer.getTranscript();
            if (!transcript || transcript.trim().length === 0) {
                return ephemeralReply("Nobody's said anything worth responding to yet.");
            }

            if (!voiceManager.connection) {
                return ephemeralReply("I'm not in a voice channel. Use ×join first.");
            }

            try {
                const isCreator = (CREATOR_ID === message.author.id);
                const guildIdStr = message.guild ? String(message.guild.id) : "dm";
                const key = convoKey(message);
                if (!history.has(key)) history.set(key, []);
                const convoHistory = history.get(key);

                // Clear transcript after processing response trigger
                transcriptBuffer.clear();

                // Pass voiceOnly = true
                await client.generateAIResponse(message, `TRANSCRIPT OF RECENT CONVERSATION:\n${transcript}\n\nPlease respond to the conversation above.`, [], convoHistory, isCreator, guildIdStr, true);
                return;
            } catch (err) {
                logError(err, "Voice Respond Error");
                return ephemeralReply("My brain glitched. Try again.");
            }
        }
    }

    // --- Autonomous Voice Interaction ---
    // Checks triggers, cooldowns, and handles voice response if applicable
    const handledByVoice = await voiceInteractions.handleVoiceInteraction(message, client);
    if (handledByVoice) {
        return; // Skip standard text AI if voice handled it (to prevent double replies)
    }

    // --- Mockery Logic ---
    if (client.mockingState.has(message.author.id)) {
        const expiresAt = client.mockingState.get(message.author.id);
        if (Date.now() > expiresAt) {
            client.mockingState.delete(message.author.id);
        } else {
            // Mockify the text (alternating caps)
            const mockText = message.content.split('').map((char, index) => 
                index % 2 === 0 ? char.toLowerCase() : char.toUpperCase()
            ).join('');
            
            // Send the mock, referencing the original message but not pinging
            await message.reply({ content: mockText, allowedMentions: { repliedUser: false } });
        }
    }

    const botId = client.user.id;

    // Only engage on DMs, mentions, or replies to KatBot
    let isReply = false;
    if (message.reference) {
        let refMessage = message.reference.resolved;
        if (!refMessage && message.reference.messageId) {
            try {
                refMessage = await message.channel.messages.fetch(message.reference.messageId);
            } catch (e) {
                // Ignore if message deleted or inaccessible
            }
        }
        
        if (refMessage && refMessage.author.id === botId) {
            isReply = true;
        }
    }

    const mentioned = (
        message.content.includes(`<@${botId}>`) ||
        message.content.includes(`<@!${botId}>`) ||
        isReply ||
        message.guild === null
    );

    if (!mentioned) {
        return;
    }

    const contentText = stripBotMentions(message.content, botId);
    if (!contentText && message.attachments.size === 0) {
        return;
    }
        
    /*
    if (contentText.length > 400) {
        const [allowed, reason] = await checkPaywall(message, "detailed_prompts");
        if (!allowed) {
            await message.reply({ content: `🛑 ${reason} (Prompt too long for free tier)`, allowedMentions: { repliedUser: false } });
            return;
        }
    }
    */

    const isCreator = (CREATOR_ID === message.author.id);
    const guildIdStr = message.guild ? String(message.guild.id) : "dm";

    const key = convoKey(message);
    if (!history.has(key)) {
        history.set(key, []);
    }
    const convoHistory = history.get(key);

    const imageUrls = message.attachments
        .filter(att => att.contentType && att.contentType.startsWith("image"))
        .map(att => att.url);

    await client.generateAIResponse(message, contentText, imageUrls, convoHistory, isCreator, guildIdStr);
});



client.login(process.env.DISCORD_TOKEN);
