const fs = require('fs');
const path = require('path');
const { logError } = require('../logging/file_logger');

class MemoryStore {
    constructor(options = {}) {
        this.dataDir = options.dataDir || path.join(__dirname, '..', '..', 'data');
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
                logError(e, "Error loading ai_memory.json");
                this.allMemories = {};
            }
        }

        if (fs.existsSync(this.protocolPath)) {
            try {
                this.serverMemories = JSON.parse(fs.readFileSync(this.protocolPath, 'utf-8'));
            } catch (e) {
                logError(e, "Error loading server_protocols.json");
                this.serverMemories = {};
            }
        }
    }

    saveUserMemory(userId, guildId, newMemory) {
        const key = `${userId}:${guildId}`;
        const memoryList = this.allMemories[key] || [];
        if (!memoryList.includes(newMemory)) {
            memoryList.push(newMemory);
            this.allMemories[key] = memoryList;
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.allMemories, null, 2), 'utf-8');
        }
    }

    getUserMemories(userId, guildId) {
        const key = `${userId}:${guildId}`;
        return this.allMemories[key] || [];
    }

    updateUserMemory(userId, guildId, index, newText) {
        const key = `${userId}:${guildId}`;
        const memoryList = this.allMemories[key] || [];
        if (index >= 0 && index < memoryList.length) {
            memoryList[index] = newText;
            this.allMemories[key] = memoryList;
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.allMemories, null, 2), 'utf-8');
            return true;
        }
        return false;
    }

    updateUserMemory(userId, guildId, index, newText) {
        const key = `${userId}:${guildId}`;
        const memoryList = this.allMemories[key] || [];
        if (index >= 0 && index < memoryList.length) {
            memoryList[index] = newText;
            this.allMemories[key] = memoryList;
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.allMemories, null, 2), 'utf-8');
            return true;
        }
        return false;
    }

    deleteUserMemory(userId, guildId, index) {
        const key = `${userId}:${guildId}`;
        const memoryList = this.allMemories[key] || [];
        if (index >= 0 && index < memoryList.length) {
            memoryList.splice(index, 1);
            this.allMemories[key] = memoryList;
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.allMemories, null, 2), 'utf-8');
            return true;
        }
        return false;
    }
}

module.exports = { MemoryStore };
