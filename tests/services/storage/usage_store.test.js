const fs = require('fs');
const path = require('path');
const os = require('os');
const { UsageStore } = require('../../../services/storage/usage_store');

class TestUsageStore extends UsageStore {
    constructor(options = {}) {
        super(options);
        this.todayStr = '2023-01-01';
        this.weekStr = '2023-01';
    }

    _getTodayStr() {
        return this.todayStr;
    }

    _getWeekStr() {
        return this.weekStr;
    }

    setToday(dateStr) {
        this.todayStr = dateStr;
    }

    setWeek(weekStr) {
        this.weekStr = weekStr;
    }
}

describe('UsageStore', () => {
    let tempDir;

    beforeEach(() => {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'usagestore-test-'));
    });

    afterEach(() => {
        if (tempDir && fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    });

    it('should increment usage', () => {
        const store = new TestUsageStore({ dataDir: tempDir });
        store.incrementUsage('user1', 'chat');
        expect(store.getUsage('user1', 'chat')).toBe(1);
        store.incrementUsage('user1', 'chat');
        expect(store.getUsage('user1', 'chat')).toBe(2);
    });

    it('should reset usage on new day', () => {
        const store = new TestUsageStore({ dataDir: tempDir });
        store.incrementUsage('user1', 'chat');
        expect(store.getUsage('user1', 'chat')).toBe(1);

        store.setToday('2023-01-02');
        expect(store.getUsage('user1', 'chat')).toBe(0); // Should be 0 before increment because date changed
        
        store.incrementUsage('user1', 'chat');
        expect(store.getUsage('user1', 'chat')).toBe(1); // Should reset and start at 1
    });

    it('should track weekly usage', () => {
        const store = new TestUsageStore({ dataDir: tempDir });
        store.incrementUsage('user1', 'art_batch');
        expect(store.getWeeklyUsage('user1', 'art_batch')).toBe(1);
    });

    it('should reset weekly usage on new week', () => {
        const store = new TestUsageStore({ dataDir: tempDir });
        store.incrementUsage('user1', 'art_batch');
        
        store.setWeek('2023-02');
        expect(store.getWeeklyUsage('user1', 'art_batch')).toBe(0);
        
        store.incrementUsage('user1', 'art_batch');
        expect(store.getWeeklyUsage('user1', 'art_batch')).toBe(1);
    });
});
