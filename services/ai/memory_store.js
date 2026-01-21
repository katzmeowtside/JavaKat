const fs = require('fs');
const path = require('path');

class MemoryStore {
    constructor() {
        this.dataDir = path.join(__dirname, '..', '..', 'data');
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
        this.memoryPath = path.join(this.dataDir, "ai_memory.json");
        this.protocolPath = path.join(this.dataDir, "server_protocols.json");

        this.serverMemories = {};
        this.allMemories = {};

        this.loadAllData();
    }

    loadAllData() {
        if (fs.existsSync(this.memoryPath)) {
            try {
                this.allMemories = JSON.parse(fs.readFileSync(this.memoryPath, 'utf-8'));
            } catch (e) {
                console.error("Error loading ai_memory.json:", e);
                this.allMemories = {};
            }
        }

        if (fs.existsSync(this.protocolPath)) {
            try {
                this.serverMemories = JSON.parse(fs.readFileSync(this.protocolPath, 'utf-8'));
            } catch (e) {
                console.error("Error loading server_protocols.json:", e);
                this.serverMemories = {};
            }
        }
    }

    savePersonalMemory(userId, newMemory) {
        const userList = this.allMemories[userId] || [];
        if (!userList.includes(newMemory)) {
            userList.push(newMemory);
            this.allMemories[userId] = userList;
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.allMemories, null, 2), 'utf-8');
        }
    }

    saveServerProtocol(guildId, instruction) {
        this.serverMemories[guildId] = instruction;
        fs.writeFileSync(this.protocolPath, JSON.stringify(this.serverMemories, null, 2), 'utf-8');
    }

    getPersonalMemories(userId) {
        return this.allMemories[userId] || [];
    }

    getServerProtocol(guildId) {
        return this.serverMemories[guildId] || "No special instructions.";
    }

    deletePersonalMemory(userId, index) {
        const userList = this.allMemories[userId] || [];
        if (index >= 0 && index < userList.length) {
            userList.splice(index, 1);
            this.allMemories[userId] = userList;
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.allMemories, null, 2), 'utf-8');
            return true;
        }
        return false;
    }
}

module.exports = { MemoryStore };
