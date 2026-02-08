require('dotenv').config();
const fs = require('fs');
const path = require('path');
const vectorMemory = require('../services/ai/vector_memory');
const { MemoryStore } = require('../services/ai/memory_store');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function ingest() {
    console.log("Starting memory ingestion...");
    const memoryStore = new MemoryStore();
    const allMemories = memoryStore.allMemories;

    let count = 0;
    
    for (const [key, memories] of Object.entries(allMemories)) {
        let userId = null;
        let guildId = null;

        if (key.includes(':')) {
            [userId, guildId] = key.split(':');
        } else if (/^\d+$/.test(key)) {
            userId = key;
        } else {
            // "memories" or other keys -> treat as global lore if useful, or skip
            if (key === 'memories') {
                userId = 'global';
            }
        }

        console.log(`Processing key: ${key} (${memories.length} items)`);

        for (const text of memories) {
            if (!text) continue;
            
            const metadata = {};
            if (userId) metadata.userId = userId;
            if (guildId) metadata.guildId = guildId;
            if (userId === 'global') metadata.isGlobal = true;

            try {
                await vectorMemory.addMemory(text, metadata);
                count++;
                process.stdout.write('.');
                // Rate limit protection: 1 request every 100ms or so
                await sleep(500); 
            } catch (e) {
                console.error(`
Failed to ingest: ${text}`, e);
            }
        }
        console.log(""); // Newline
    }

    console.log(`
Ingestion complete. Processed ${count} memories.`);
}

ingest().catch(console.error);
