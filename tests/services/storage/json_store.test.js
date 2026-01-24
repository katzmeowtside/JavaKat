const fs = require('fs');
const path = require('path');
const os = require('os');
const { JsonStore } = require('../../../services/storage/json_store');

describe('JsonStore', () => {
    let tempDir;

    beforeEach(() => {
        // Create a temporary directory for each test
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsonstore-test-'));
    });

    afterEach(() => {
        // Cleanup the temporary directory
        if (tempDir && fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    });

    it('should initialize with empty data if file does not exist', () => {
        const store = new JsonStore('test.json', { dataDir: tempDir });
        expect(store.all()).toEqual({});
    });

    it('should save and load data', () => {
        const store = new JsonStore('test.json', { dataDir: tempDir });
        store.set('key', 'value');
        
        // Create a new instance to verify persistence
        const store2 = new JsonStore('test.json', { dataDir: tempDir });
        expect(store2.get('key')).toBe('value');
    });

    it('should get default value if key is missing', () => {
        const store = new JsonStore('test.json', { dataDir: tempDir });
        expect(store.get('missing', 'default')).toBe('default');
    });

    it('should delete keys', () => {
        const store = new JsonStore('test.json', { dataDir: tempDir });
        store.set('key', 'value');
        store.delete('key');
        expect(store.get('key')).toBeNull();
    });
    
    it('should handle complex objects', () => {
        const store = new JsonStore('test.json', { dataDir: tempDir });
        const data = { foo: 'bar', nested: { a: 1 } };
        store.set('complex', data);
        
        const store2 = new JsonStore('test.json', { dataDir: tempDir });
        expect(store2.get('complex')).toEqual(data);
    });
});
