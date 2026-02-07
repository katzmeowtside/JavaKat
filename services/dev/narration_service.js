const { EmbedBuilder } = require('discord.js');
const readline = require('readline');

class NarrationService {
    constructor(client) {
        this.client = client;
        this.events = [];
        this.channelId = process.env.DEVLOG_CHANNEL_ID;
        this.stdinClosed = false;
        this.posting = false;
    }

    start() {
        if (!this.channelId) {
            console.warn('[NarrationService] DEVLOG_CHANNEL_ID not set. Narration service will not post.');
            return;
        }

        const rl = readline.createInterface({
            input: process.stdin,
            terminal: false
        });

        rl.on('line', (line) => {
            if (!line.trim()) return;
            try {
                const event = JSON.parse(line);
                if (event && typeof event === 'object') {
                    this.events.push(event);
                }
            } catch (e) {
                // Silently ignore malformed input as per spec (structured input only)
            }
        });

        rl.on('close', async () => {
            this.stdinClosed = true;
            if (this.events.length > 0) {
                await this.attemptPost();
            }
        });
    }

    async attemptPost() {
        if (this.posting) return;
        this.posting = true;

        // Wait for client to be ready if it's not
        let attempts = 0;
        while (!this.client.isReady() && attempts < 30) {
            await new Promise(r => setTimeout(r, 1000));
            attempts++;
        }

        if (this.client.isReady()) {
            await this.postDevLog();
        } else {
            console.error('[NarrationService] Client never became ready. Could not post devlog.');
        }
        
        this.posting = false;
    }

    async postDevLog() {
        try {
            const channel = await this.client.channels.fetch(this.channelId);
            if (!channel) {
                console.error(`[NarrationService] Channel ${this.channelId} not found.`);
                return;
            }

            const embed = new EmbedBuilder()
                .setTitle('Development Update')
                .setColor(0xFF0000) // Red
                .setTimestamp();

            const eventStrings = this.events.map(e => {
                const category = e.category ? `**[${e.category.toUpperCase()}]**` : '';
                const area = e.area ? ` __${e.area}__` : '';
                const motivation = e.motivation ? `\n*Motivation:* ${e.motivation}` : '';
                const outcome = e.outcome ? `\n*Outcome:* ${e.outcome}` : '';
                const stability = e.stability ? `\n*Stability:* ${e.stability}` : '';
                const next = e.next ? `\n*Next:* ${e.next}` : '';
                
                return `${category}${area}${motivation}${outcome}${stability}${next}\n`;
            });

            let description = eventStrings.join('\n');
            if (description.length > 4096) {
                description = description.substring(0, 4093) + '...';
            }

            embed.setDescription(description);

            await channel.send({ embeds: [embed] });
            console.log(`[NarrationService] Successfully posted ${this.events.length} events to devlog.`);
        } catch (error) {
            console.error('[NarrationService] Error posting devlog:', error);
        }
    }
}

module.exports = NarrationService;
