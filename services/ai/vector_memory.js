const fs = require('fs');
const path = require('path');
const { genAITextClient } = require('../Google/client');
const { logError, logInfo } = require('../logging/file_logger');

class VectorMemory {
    constructor() {
        this.dataDir = path.join(__dirname, '..', '..', 'data');
        this.memoryPath = path.join(this.dataDir, "vector_memory.json");
        this.vectors = [];
        this.model = "text-embedding-004";
        this.load();
    }

    load() {
        if (fs.existsSync(this.memoryPath)) {
            try {
                const data = fs.readFileSync(this.memoryPath, 'utf-8');
                this.vectors = JSON.parse(data);
            } catch (e) {
                logError(e, "Error loading vector_memory.json");
                this.vectors = [];
            }
        } else {
            this.vectors = [];
        }
    }

    save() {
        try {
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.vectors, null, 2), 'utf-8');
        } catch (e) {
            logError(e, "Error saving vector_memory.json");
        }
    }

    async getEmbedding(text) {
        if (!genAITextClient) {
            throw new Error("GenAI client not initialized");
        }
        try {
            const result = await genAITextClient.models.embedContent({
                model: this.model,
                contents: [{ parts: [{ text: text }] }]
            });
            return result.embedding.values;
        } catch (e) {
            logError(e, `Failed to get embedding for text: ${text.substring(0, 50)}...`);
            return null;
        }
    }

    async addMemory(text, metadata = {}) {
        if (!text || typeof text !== 'string') return;
        
        // Deduplication check (exact match)
        const exists = this.vectors.find(v => v.text === text && v.metadata.userId === metadata.userId);
        if (exists) return;

        const embedding = await this.getEmbedding(text);
        if (embedding) {
            const memory = {
                id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
                text: text,
                embedding: embedding,
                metadata: {
                    timestamp: new Date().toISOString(),
                    ...metadata
                }
            };
            this.vectors.push(memory);
            this.save();
            logInfo(`Added vector memory: "${text.substring(0, 30)}..."`, "VectorMemory");
        }
    }

    cosineSimilarity(vecA, vecB) {
        let dotProduct = 0;
        let magnitudeA = 0;
        let magnitudeB = 0;
        for (let i = 0; i < vecA.length; i++) {
            dotProduct += vecA[i] * vecB[i];
            magnitudeA += vecA[i] * vecA[i];
            magnitudeB += vecB[i] * vecB[i];
        }
        magnitudeA = Math.sqrt(magnitudeA);
        magnitudeB = Math.sqrt(magnitudeB);
        if (magnitudeA === 0 || magnitudeB === 0) return 0;
        return dotProduct / (magnitudeA * magnitudeB);
    }

    async search(queryText, limit = 3, filter = {}) {
        const queryEmbedding = await this.getEmbedding(queryText);
        if (!queryEmbedding) return [];

        let candidates = this.vectors;

        // Apply filters
        if (filter.userId) {
            candidates = candidates.filter(v => !v.metadata.userId || v.metadata.userId === filter.userId || v.metadata.isGlobal);
        }
        if (filter.guildId) {
             candidates = candidates.filter(v => !v.metadata.guildId || v.metadata.guildId === filter.guildId || v.metadata.isGlobal);
        }

        const scored = candidates.map(vec => ({
            ...vec,
            score: this.cosineSimilarity(queryEmbedding, vec.embedding)
        }));

        // Sort by score descending
        scored.sort((a, b) => b.score - a.score);

        // Filter by threshold (e.g., 0.6)
        const relevant = scored.filter(s => s.score > 0.6);

        return relevant.slice(0, limit);
    }
}

module.exports = new VectorMemory();
