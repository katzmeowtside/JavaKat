// Mock dependencies before require
const mockJsonStore = {
    get: jest.fn()
};

const mockMemoryStore = {
    getUserMemories: jest.fn()
};

jest.mock('../../../services/storage/json_store', () => {
    return {
        JsonStore: jest.fn(() => mockJsonStore)
    };
});

jest.mock('../../../services/ai/memory_store', () => {
    return {
        MemoryStore: jest.fn(() => mockMemoryStore)
    };
});

const { getSystemPrompt } = require('../../../services/ai/system_prompt');

describe('system_prompt', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockJsonStore.get.mockReturnValue({}); // Default config
        mockMemoryStore.getUserMemories.mockReturnValue([]);
    });

    it('should return default prompt', async () => {
        const prompt = await getSystemPrompt('user1', { guild: { id: 'guild1' } });
        expect(prompt).toContain('You are KatBot.');
        expect(prompt).toContain('standard text or bullet points'); // check for static content
    });

    it('should include personality override', async () => {
        mockJsonStore.get.mockReturnValue({ personality: 'glitch' });
        const prompt = await getSystemPrompt('user1', { guild: { id: 'guild1' } });
        expect(prompt).toContain('Your personality is more erratic');
    });

    it('should include custom personality override', async () => {
        mockJsonStore.get.mockReturnValue({ 
            personality: 'custom', 
            custom_prompt: 'Be a pirate.' 
        });
        const prompt = await getSystemPrompt('user1', { guild: { id: 'guild1' } });
        expect(prompt).toContain('CUSTOM OVERRIDE: Be a pirate.');
    });

    it('should include user memories', async () => {
        mockMemoryStore.getUserMemories.mockReturnValue(['User loves pizza']);
        const prompt = await getSystemPrompt('user1', { guild: { id: 'guild1' } });
        expect(prompt).toContain('User loves pizza');
        expect(prompt).toContain('### YOUR MEMORIES OF THIS USER IN THIS SERVER ###');
    });

    it('should include current time awareness', async () => {
        const prompt = await getSystemPrompt('user1', { guild: { id: 'guild1' } });
        expect(prompt).toContain('[CURRENT TIME:');
        expect(prompt).toContain('(UTC)]');
    });

    it('should include user memories with relative time', async () => {
        mockMemoryStore.getUserMemories.mockReturnValue([
            { text: 'User loves pizza', timestamp: new Date().toISOString() }
        ]);
        const prompt = await getSystemPrompt('user1', { guild: { id: 'guild1' } });
        expect(prompt).toContain('User loves pizza');
        expect(prompt).toContain('(Saved');
    });

    it('should include creator context', async () => {
        const prompt = await getSystemPrompt('user1', { guild: { id: 'guild1' } }, true);
        expect(prompt).toContain('### CREATOR OVERRIDE ###');
    });
});
