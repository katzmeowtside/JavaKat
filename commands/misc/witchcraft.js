const { MessageFlags, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPaywall } = require('../../services/permissions/paywall');
const tarotData = require('../../data/tarot/thoth_tarot_data.json');

// --- Pre-process Tarot Data ---
const majorArcana = tarotData["Major Arcana"] || [];
const minorArcana = tarotData["Minor Arcana"] || {};
const cups = minorArcana["Cups"] || [];
const disks = minorArcana["Disks"] || [];
const swords = minorArcana["Swords"] || [];
const wands = minorArcana["Wands"] || [];

const FULL_DECK = [...majorArcana, ...cups, ...disks, ...swords, ...wands];

function getCardName(card) {
    if (card.title && card.title !== "Unknown Title") {
        return card.title;
    }
    // Fallback: derive from URL
    if (card.url) {
        try {
            const urlParts = card.url.split('/').filter(p => p.length > 0);
            const slug = urlParts[urlParts.length - 1];
            return slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
        } catch (e) {
            return "Unknown Card";
        }
    }
    return "Unknown Card";
}

function drawCards(count) {
    const shuffled = [...FULL_DECK].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count).map(card => ({
        ...card,
        orientation: Math.random() < 0.5 ? "Upright" : "Reversed"
    }));
}

// --- Text Parsing Helpers ---
function extractCardSections(text) {
    if (!text) return { General: "No description available." };
    
    const sections = {};
    const keywords = ["Drive:", "Light:", "Shadow:", "Reversed:", "Keywords:", "Advice:", "Revelation:", "Suggestion:", "Question:"];
    
    // Find indices of all keywords
    let indices = keywords.map(k => ({ key: k, index: text.indexOf(k) })).filter(x => x.index !== -1);
    indices.sort((a, b) => a.index - b.index);
    
    // Extract general text (before first keyword)
    if (indices.length > 0) {
        const general = text.substring(0, indices[0].index).trim();
        if (general) sections["General"] = general;
    } else {
        sections["General"] = text;
    }
    
    // Extract sections between keywords
    for (let i = 0; i < indices.length; i++) {
        const current = indices[i];
        const next = indices[i+1];
        const end = next ? next.index : text.length;
        const content = text.substring(current.index + current.key.length, end).trim();
        if (content) sections[current.key.replace(':', '')] = content;
    }
    
    return sections;
}

function getCardMeaning(card) {
    const sections = extractCardSections(card.description);
    let meaning = "";
    
    if (card.orientation === "Reversed") {
        if (sections["Reversed"]) meaning = `**Reversed:** ${sections["Reversed"]}`;
        else if (sections["Shadow"]) meaning = `**Shadow:** ${sections["Shadow"]}`;
        else meaning = sections["General"] || "Trust your intuition.";
    } else {
        if (sections["Light"]) meaning = `**Light:** ${sections["Light"]}`;
        else if (sections["General"]) meaning = sections["General"];
        else meaning = "Trust your intuition.";
    }
    
    // Add advice if available and not too long
    if (sections["Advice"] && meaning.length < 300) {
        meaning += `\n\n**Advice:** ${sections["Advice"]}`;
    }

    return meaning;
}

function getShortMeaning(card) {
    const sections = extractCardSections(card.description);
    // For spreads, prefer concise keywords or drive
    if (card.orientation === "Reversed" && sections["Shadow"]) return `*Shadow:* ${sections["Shadow"]}`;
    if (card.orientation === "Upright" && sections["Light"]) return `*Light:* ${sections["Light"]}`;
    if (sections["Drive"]) return `*Drive:* ${sections["Drive"]}`;
    if (sections["Keywords"]) return `*Keywords:* ${sections["Keywords"]}`;
    
    // Fallback: truncated general
    const general = sections["General"] || "";
    return general.split('.')[0] + ".";
}

const SHUFFLE_MESSAGES = [
    "🎴 *Shuffling the deck... Focus on your intent...*",
    "✨ *The cards are aligning with your energy...*",
    "🔮 *Consulting the ancient wisdom...*",
    "🌑 *Drawing from the void...*",
    "🕯️ *Clearing the space for your reading...*"
];

const YES_NO_ORACLE = ["Yes", "No", "Maybe", "Ask again later", "The answer is unclear"];
const SIGIL_ACTIONS = ["Focus on your breath", "Listen to a specific sound", "Feel the ground beneath you"];
const GROUNDING_EXERCISES = ["Name 5 things you can see", "Name 4 things you can feel", "Name 3 things you can hear"];

const CELTIC_CROSS_POSITIONS = [
    "1. The Heart of the Matter",
    "2. The Challenge",
    "3. The Root (Unconscious)",
    "4. The Past",
    "5. The Crown (Conscious)",
    "6. The Future",
    "7. The Self",
    "8. The Environment",
    "9. Hopes and Fears",
    "10. The Outcome"
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('witchcraft')
        .setDescription('Divination, reflection, and symbolic tools.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('tarot')
                .setDescription('Draws tarot cards.')
                .addStringOption(option => 
                    option.setName('question')
                        .setDescription('Your question for the cards.')
                        .setRequired(false))
                .addStringOption(option =>
                    option.setName('spread')
                        .setDescription('Choose a spread type.')
                        .setRequired(false)
                        .addChoices(
                            { name: 'Single Card', value: 'single' },
                            { name: '3-Card Spread', value: 'spread_3' },
                            { name: 'Celtic Cross (10 Cards)', value: 'celtic_cross' }
                        ))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('yesno')
                .setDescription('A yes/no oracle.')
                .addStringOption(option => option.setName('question').setDescription('Your question for the oracle.').setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('sigil')
                .setDescription('Generates a sigil creation prompt.')
                .addStringOption(option => option.setName('intent').setDescription('Your intent for the sigil.').setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('ground')
                .setDescription('Provides a random grounding exercise.')
        ),

    async execute(client, interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "personality_flavor");
        if (!allowed) {
            return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'tarot') {
            const question = interaction.options.getString('question');
            const spread = interaction.options.getString('spread') || 'single';
            
            // Atmospheric start
            const shuffleMsg = SHUFFLE_MESSAGES[Math.floor(Math.random() * SHUFFLE_MESSAGES.length)];
            await interaction.reply({ content: shuffleMsg });
            await new Promise(r => setTimeout(r, 2500));

            const embed = new EmbedBuilder().setColor('#9b59b6');
            const userIcon = interaction.user.displayAvatarURL();
            const userName = interaction.user.username;

            if (question) {
                embed.setAuthor({ name: `Question: ${question}`, iconURL: userIcon });
            } else {
                embed.setAuthor({ name: `Reading for ${userName}`, iconURL: userIcon });
            }

            if (spread === 'single') {
                const [cardData] = drawCards(1);
                const cardName = getCardName(cardData);
                const meaning = getCardMeaning(cardData);
                
                // Truncate if extremely long (Discord limit 4096 for desc, but let's be safe)
                const safeMeaning = meaning.length > 2000 ? meaning.substring(0, 1997) + "..." : meaning;

                embed.setTitle(`🜂 ${cardName} (${cardData.orientation})`);
                embed.setDescription(`${safeMeaning}\n\n[Read more on Thoth Readings](${cardData.url})`);
                embed.setFooter({ text: "Single Card Draw" });

            } else if (spread === 'spread_3') {
                const cards = drawCards(3);
                const positions = ["The Past", "The Present", "The Future"];
                
                embed.setTitle("🜂 Three Card Spread");
                
                cards.forEach((card, index) => {
                    const cardName = getCardName(card);
                    const shortMeaning = getShortMeaning(card);
                    
                    embed.addFields({
                        name: `${positions[index]}`, 
                        value: `**${cardName}** (${card.orientation})\n${shortMeaning}\n[View Card](${card.url})`, 
                        inline: false 
                    });
                });

            } else if (spread === 'celtic_cross') {
                const cards = drawCards(10);
                embed.setTitle("🜂 Celtic Cross Spread");
                embed.setDescription("A comprehensive look at your situation.");

                cards.forEach((card, index) => {
                    const cardName = getCardName(card);
                    const shortMeaning = getShortMeaning(card);
                    // Use shortened content to avoid hitting the 6000 char embed limit
                    // Truncate shortMeaning if it's still surprisingly long
                    const safeShort = shortMeaning.length > 150 ? shortMeaning.substring(0, 147) + "..." : shortMeaning;

                    embed.addFields({
                        name: CELTIC_CROSS_POSITIONS[index], 
                        value: `**${cardName}** (${card.orientation})\n${safeShort}`, 
                        inline: true 
                    });
                });
                
                embed.setFooter({ text: "Consult the Thoth Tarot for detailed interpretations." });
            }
            
            await interaction.editReply({ content: null, embeds: [embed] });
            
        } else if (subcommand === 'yesno') {
            const question = interaction.options.getString('question');
            const answer = YES_NO_ORACLE[Math.floor(Math.random() * YES_NO_ORACLE.length)];

            let response = "🜂 **Yes / No Oracle**\n";
            if (question) {
                response += `**Question:** ${question}\n`;
            }
            response += `**Answer:** ${answer}`;

            await interaction.reply(response);

        } else if (subcommand === 'sigil') {
            const intent = interaction.options.getString('intent');
            const action = SIGIL_ACTIONS[Math.floor(Math.random() * SIGIL_ACTIONS.length)];

            let response = "🜂 **Sigil Prompt**\n";
            if (intent) {
                response += `**Intent:** ${intent}\n`;
            }
            response += `**Focus:** ${action}\n` +
                        "Write the intent without vowels, combine the remaining letters,\n" +
                        "simplify into a symbol, then release attachment to outcome.";
            
            await interaction.reply(response);

        } else if (subcommand === 'ground') {
            const exercise = GROUNDING_EXERCISES[Math.floor(Math.random() * GROUNDING_EXERCISES.length)];
            await interaction.reply(`🜂 **Grounding:** ${exercise}`);
        }
    },
};