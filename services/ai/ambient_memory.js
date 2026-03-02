const fs = require('fs');
const path = require('path');
const { genAITextClient } = require('../Google/client');
const { logError, logInfo, logWarn } = require('../logging/file_logger');

const EXTRACTION_PROMPT = `You are a memory extraction engine. Given a user message and bot reply, extract 0-3 memorable facts about the USER (not the bot).

Focus on:
- Personal details (name, age, location, pets, job, hobbies)
- Preferences and opinions (likes, dislikes, favorites)
- Life events (got a new pet, started a job, broke up)
- Emotional moments (excited about something, stressed, celebrating)
- Recurring topics or interests

Rules:
- Output ONLY a JSON array of objects, nothing else
- Each object: { "text": "fact about user", "topic": "category", "type": "preference|fact|event|emotion", "sentiment": 0.0 }
- sentiment: -1.0 (very negative) to 1.0 (very positive), 0.0 = neutral
- topic: short category like "pets", "work", "music", "gaming", "food", etc.
- If nothing memorable, output: []
- Do NOT extract greetings, generic chat, or bot-related facts
- Keep each fact concise (under 100 chars)
- Do NOT wrap in markdown code blocks`;

class AmbientMemory {
    constructor() {
        this.dataDir = path.join(__dirname, '..', '..', 'data');
        this.memoryPath = path.join(this.dataDir, 'ambient_memory.json');
        this.snippets = [];
        this.embeddingModel = 'text-embedding-004';
        this.extractionModel = 'gemini-2.5-flash';
        this.lastExtraction = new Map(); // userId -> timestamp
        this.extractionCooldown = 30_000; // 30 seconds
        this.maxSnippetsPerUser = 200;
        this.dirty = false;
        this.saveTimer = null;
        this.load();
    }

    // --- Storage ---

    load() {
        if (fs.existsSync(this.memoryPath)) {
            try {
                const data = fs.readFileSync(this.memoryPath, 'utf-8');
                this.snippets = JSON.parse(data);
            } catch (e) {
                logError(e, 'AmbientMemory: Error loading ambient_memory.json');
                this.snippets = [];
            }
        }
    }

    scheduleSave() {
        if (this.dirty) return;
        this.dirty = true;
        if (this.saveTimer) clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => {
            this._writeToDisk();
            this.dirty = false;
            this.saveTimer = null;
        }, 5000);
    }

    _writeToDisk() {
        try {
            if (!fs.existsSync(this.dataDir)) {
                fs.mkdirSync(this.dataDir, { recursive: true });
            }
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.snippets, null, 2), 'utf-8');
        } catch (e) {
            logError(e, 'AmbientMemory: Error saving ambient_memory.json');
        }
    }

    // --- Embeddings ---

    async getEmbedding(text) {
        if (!genAITextClient) return null;
        try {
            const result = await genAITextClient.models.embedContent({
                model: this.embeddingModel,
                contents: [{ parts: [{ text }] }]
            });
            return result.embedding.values;
        } catch (e) {
            logError(e, `AmbientMemory: Embedding failed for "${text.substring(0, 50)}..."`);
            return null;
        }
    }

    cosineSimilarity(vecA, vecB) {
        if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
        let dot = 0, magA = 0, magB = 0;
        for (let i = 0; i < vecA.length; i++) {
            dot += vecA[i] * vecB[i];
            magA += vecA[i] * vecA[i];
            magB += vecB[i] * vecB[i];
        }
        magA = Math.sqrt(magA);
        magB = Math.sqrt(magB);
        if (magA === 0 || magB === 0) return 0;
        return dot / (magA * magB);
    }

    // --- Rate Limiting ---

    recordMessage(userId) {
        // Just tracks that a message happened — used by shouldExtract
    }

    shouldExtract(userId) {
        const last = this.lastExtraction.get(userId) || 0;
        return (Date.now() - last) >= this.extractionCooldown;
    }

    // --- Extraction ---

    async captureFromExchange(userText, botReply, userId, guildId) {
        this.lastExtraction.set(userId, Date.now());

        if (!genAITextClient) return;
        if (!userText || userText.length < 10) return;

        try {
            const prompt = `User message: "${userText}"\nBot reply: "${botReply}"`;

            const result = await genAITextClient.models.generateContent({
                model: this.extractionModel,
                contents: [
                    { role: 'user', parts: [{ text: prompt }] }
                ],
                config: {
                    systemInstruction: EXTRACTION_PROMPT,
                    temperature: 0.2,
                    maxOutputTokens: 300,
                }
            });

            const responseText = result.text?.trim();
            if (!responseText || responseText === '[]') return;

            let facts;
            try {
                // Strip markdown code fences if present
                const cleaned = responseText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
                facts = JSON.parse(cleaned);
            } catch (e) {
                logWarn(`AmbientMemory: Failed to parse extraction response: ${responseText.substring(0, 100)}`, 'Ambient Parse');
                return;
            }

            if (!Array.isArray(facts) || facts.length === 0) return;

            for (const fact of facts.slice(0, 3)) {
                if (!fact.text || typeof fact.text !== 'string') continue;
                await this._storeSnippet(fact, userId, guildId);
            }
        } catch (e) {
            logError(e, 'AmbientMemory: Extraction failed');
        }
    }

    async _storeSnippet(fact, userId, guildId) {
        const embedding = await this.getEmbedding(fact.text);
        if (!embedding) return;

        // Dedup check — find existing snippets for this user+guild
        const userSnippets = this.snippets.filter(s => s.userId === userId && s.guildId === guildId);

        for (const existing of userSnippets) {
            const sim = this.cosineSimilarity(embedding, existing.embedding);
            if (sim > 0.85) {
                // Merge: boost frequency and weight, update text if newer is longer
                existing.frequency = (existing.frequency || 1) + 1;
                existing.weight = Math.min(1.0, (existing.weight || 0.5) + 0.1);
                existing.lastReferencedAt = new Date().toISOString();
                if (fact.text.length > existing.text.length) {
                    existing.text = fact.text;
                    existing.embedding = embedding;
                }
                logInfo(`AmbientMemory: merged into existing "${existing.text.substring(0, 40)}..." (freq: ${existing.frequency})`, 'Ambient');
                this.scheduleSave();
                return;
            }
        }

        // Enforce per-user cap
        if (userSnippets.length >= this.maxSnippetsPerUser) {
            // Remove lowest-weight snippet
            const sorted = userSnippets.sort((a, b) => (a.weight || 0.5) - (b.weight || 0.5));
            const weakest = sorted[0];
            const idx = this.snippets.indexOf(weakest);
            if (idx !== -1) this.snippets.splice(idx, 1);
        }

        const snippet = {
            id: Date.now().toString(36) + Math.random().toString(36).substring(2, 7),
            userId,
            guildId,
            text: fact.text,
            topic: fact.topic || 'general',
            type: fact.type || 'fact',
            embedding,
            weight: 0.5,
            frequency: 1,
            sentiment: typeof fact.sentiment === 'number' ? fact.sentiment : 0,
            createdAt: new Date().toISOString(),
            lastReferencedAt: new Date().toISOString(),
            lastDecayedAt: new Date().toISOString(),
        };

        this.snippets.push(snippet);
        logInfo(`AmbientMemory: captured "${fact.text.substring(0, 50)}" [${fact.topic}/${fact.type}]`, 'Ambient');
        this.scheduleSave();
    }

    // --- Search / Retrieval ---

    async search(queryText, userId, guildId, limit = 5) {
        const userSnippets = this.snippets.filter(s => s.userId === userId && s.guildId === guildId);
        if (userSnippets.length === 0) return [];

        const queryEmbedding = await this.getEmbedding(queryText);
        if (!queryEmbedding) return [];

        const now = Date.now();
        const HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
        const DECAY_CONSTANT = Math.LN2 / HALF_LIFE_MS;

        const scored = userSnippets.map(snippet => {
            // Semantic similarity (50%)
            const similarity = this.cosineSimilarity(queryEmbedding, snippet.embedding);

            // Recency (25%) — exponential decay from lastReferencedAt
            const age = now - new Date(snippet.lastReferencedAt).getTime();
            const recency = Math.exp(-DECAY_CONSTANT * age);

            // Frequency (15%) — logarithmic scaling
            const frequency = Math.min(1.0, Math.log2((snippet.frequency || 1) + 1) / 5);

            // Engagement (10%) — absolute sentiment value
            const engagement = Math.abs(snippet.sentiment || 0);

            const compositeScore = (0.50 * similarity) + (0.25 * recency) + (0.15 * frequency) + (0.10 * engagement);

            return { ...snippet, similarity, compositeScore };
        });

        // Sort by composite score
        scored.sort((a, b) => b.compositeScore - a.compositeScore);

        // Filter out very low similarity (noise)
        const relevant = scored.filter(s => s.similarity > 0.3);

        // Topic diversity pass: max 2 per topic
        const topicCounts = {};
        const diverse = [];
        for (const s of relevant) {
            const topic = s.topic || 'general';
            topicCounts[topic] = (topicCounts[topic] || 0) + 1;
            if (topicCounts[topic] <= 2) {
                diverse.push(s);
            }
            if (diverse.length >= limit) break;
        }

        // Update lastReferencedAt for retrieved snippets
        for (const result of diverse) {
            const original = this.snippets.find(s => s.id === result.id);
            if (original) {
                original.lastReferencedAt = new Date().toISOString();
            }
        }
        if (diverse.length > 0) this.scheduleSave();

        return diverse;
    }

    // --- Decay ---

    runDecaySweep() {
        const now = Date.now();
        const DAY_MS = 24 * 60 * 60 * 1000;
        const DECAY_RATE = 0.02; // 2% per day
        const PRUNE_THRESHOLD = 0.05;
        const PRUNE_AGE = 30 * DAY_MS;
        let pruned = 0;
        let decayed = 0;

        for (let i = this.snippets.length - 1; i >= 0; i--) {
            const snippet = this.snippets[i];
            const lastRef = new Date(snippet.lastReferencedAt || snippet.createdAt).getTime();
            const lastDecay = new Date(snippet.lastDecayedAt || snippet.createdAt).getTime();
            const daysSinceDecay = (now - lastDecay) / DAY_MS;

            if (daysSinceDecay < 0.5) continue; // Skip if decayed recently

            // Calculate decay
            const decayAmount = DECAY_RATE * daysSinceDecay;
            // Frequency-based floor: higher frequency = higher floor
            const floor = Math.min(0.3, 0.05 * Math.log2((snippet.frequency || 1) + 1));

            snippet.weight = Math.max(floor, (snippet.weight || 0.5) - decayAmount);
            snippet.lastDecayedAt = new Date().toISOString();
            decayed++;

            // Prune if below threshold and unreferenced for 30+ days
            const daysSinceRef = now - lastRef;
            if (snippet.weight <= PRUNE_THRESHOLD && daysSinceRef > PRUNE_AGE) {
                this.snippets.splice(i, 1);
                pruned++;
            }
        }

        if (decayed > 0 || pruned > 0) {
            logInfo(`AmbientMemory: Decay sweep — ${decayed} decayed, ${pruned} pruned (${this.snippets.length} remaining)`, 'Ambient');
            this.scheduleSave();
        }
    }

    // --- User Data Access ---

    getUserSnippets(userId, guildId) {
        return this.snippets
            .filter(s => s.userId === userId && s.guildId === guildId)
            .sort((a, b) => (b.weight || 0.5) - (a.weight || 0.5));
    }

    deleteUserSnippets(userId, guildId) {
        const before = this.snippets.length;
        this.snippets = this.snippets.filter(s => !(s.userId === userId && s.guildId === guildId));
        const removed = before - this.snippets.length;
        if (removed > 0) this.scheduleSave();
        return removed;
    }

    deleteSnippetById(id, userId) {
        const idx = this.snippets.findIndex(s => s.id === id && s.userId === userId);
        if (idx === -1) return false;
        this.snippets.splice(idx, 1);
        this.scheduleSave();
        return true;
    }
}

module.exports = new AmbientMemory();
