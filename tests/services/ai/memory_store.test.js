const fs = require('fs');
const path = require('path');
const os = require('os');
const { MemoryStore } = require('../../../services/ai/memory_store');

describe('MemoryStore', () => {
    let tempDir;

    beforeEach(() => {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-store-test-'));
    });

    afterEach(() => {
        if (tempDir && fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    });

    it('should initialize with empty memories', () => {
        const store = new MemoryStore({ dataDir: tempDir });
        expect(store.getUserMemories('user1', 'guild1')).toEqual([]);
    });

    it('should save and retrieve user memory', () => {
        const store = new MemoryStore({ dataDir: tempDir });
        store.saveUserMemory('user1', 'guild1', 'My name is Bob');
        
        expect(store.getUserMemories('user1', 'guild1')).toEqual(['My name is Bob']);
    });

    it('should persist memory to file', () => {
        const store1 = new MemoryStore({ dataDir: tempDir });
        store1.saveUserMemory('user1', 'guild1', 'Persistent Memory');
        
        const store2 = new MemoryStore({ dataDir: tempDir });
        expect(store2.getUserMemories('user1', 'guild1')).toEqual(['Persistent Memory']);
    });

    it('should update user memory', () => {
        const store = new MemoryStore({ dataDir: tempDir });
        store.saveUserMemory('user1', 'guild1', 'Old Memory');
        
        const result = store.updateUserMemory('user1', 'guild1', 0, 'New Memory');
        expect(result).toBe(true);
        expect(store.getUserMemories('user1', 'guild1')).toEqual(['New Memory']);
    });

    it('should delete user memory', () => {
        const store = new MemoryStore({ dataDir: tempDir });
        store.saveUserMemory('user1', 'guild1', 'To be deleted');
        
        const result = store.deleteUserMemory('user1', 'guild1', 0);
        expect(result).toBe(true);
        expect(store.getUserMemories('user1', 'guild1')).toEqual([]);
    });

    it('should handle invalid indices', () => {
        const store = new MemoryStore({ dataDir: tempDir });
        expect(store.updateUserMemory('user1', 'guild1', 0, 'Text')).toBe(false);
        expect(store.deleteUserMemory('user1', 'guild1', 0)).toBe(false);
    });
});
