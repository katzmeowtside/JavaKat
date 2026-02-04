const { UsageStore } = require('../../../services/storage/usage_store');
const { JsonStore } = require('../../../services/storage/json_store');
const { get_creator_id } = require('../../../services/ai/engine');

// Define mock instances
const mockUsageStoreInstance = {
    getUsage: jest.fn(),
    getWeeklyUsage: jest.fn(),
    incrementUsage: jest.fn(),
};

const mockPremiumStoreInstance = {
    get: jest.fn(),
};

// Mock dependencies
jest.mock('../../../services/storage/usage_store', () => {
    return {
        UsageStore: jest.fn(() => mockUsageStoreInstance)
    };
});

jest.mock('../../../services/storage/json_store', () => {
    return {
        JsonStore: jest.fn(() => mockPremiumStoreInstance)
    };
});

jest.mock('../../../services/ai/engine', () => ({
    get_creator_id: jest.fn(),
}));

jest.mock('../../../services/config_loader', () => ({
    loadConfig: jest.fn(),
}));

// Import module under test AFTER mocking
const { getUserCapabilities, checkPaywall } = require('../../../services/permissions/paywall');

describe('paywall', () => {
    const CREATOR_ID = 'creator-123';
    const USER_ID = 'user-456';
    const PREMIUM_ROLE_ID = '1458476252422734072';
    
    beforeEach(() => {
        jest.clearAllMocks();
        get_creator_id.mockReturnValue(CREATOR_ID);
        
        // Default store behaviors
        mockUsageStoreInstance.getUsage.mockReturnValue(0);
        mockUsageStoreInstance.getWeeklyUsage.mockReturnValue(0);
        mockPremiumStoreInstance.get.mockReturnValue(null);
    });

    describe('getUserCapabilities', () => {
        it('should return creator capabilities for creator', async () => {
            const user = { id: CREATOR_ID };
            const caps = await getUserCapabilities(user);
            expect(caps.is_creator).toBe(true);
            expect(caps.limits.chat).toBe(99999);
        });

        it('should return default limits for normal user', async () => {
            const user = { id: USER_ID };
            const caps = await getUserCapabilities(user);
            expect(caps.is_creator).toBe(false);
            expect(caps.limits.chat).toBe(999);
            expect(caps.limits.art).toBe(7);
        });

        it('should grant unlimited access to premium role ID 1458476252422734072', async () => {
            const user = { id: USER_ID };
            
            const mockCollection = (items) => ({
                map: (fn) => items.map(fn),
                has: (id) => items.some(i => i.id === id),
                some: (fn) => items.some(fn),
                filter: (fn) => mockCollection(items.filter(fn))
            });

            const member = {
                id: USER_ID,
                user: user,
                roles: {
                    cache: mockCollection([
                        { id: PREMIUM_ROLE_ID, name: 'Premium' }
                    ])
                }
            };
            
            const caps = await getUserCapabilities(member);
            expect(caps.limits.chat).toBe(99999);
            expect(caps.features.has('detailed_prompts')).toBe(true);
        });
    });

    describe('checkPaywall', () => {
        it('should allow chat', async () => {
            const user = { id: USER_ID };
            const [allowed, msg] = await checkPaywall({ author: user }, 'chat');
            expect(allowed).toBe(true);
        });

        it('should enforce art daily limit', async () => {
            const user = { id: USER_ID };
            // Default limit is 7
            mockUsageStoreInstance.getUsage.mockReturnValue(7);
            
            const [allowed, msg] = await checkPaywall({ author: user }, 'art');
            expect(allowed).toBe(false);
            expect(msg).toContain('Daily Art Limit Reached');
        });

        it('should allow art if under limit', async () => {
            const user = { id: USER_ID };
            mockUsageStoreInstance.getUsage.mockReturnValue(6);
            
            const [allowed, msg] = await checkPaywall({ author: user }, 'art');
            expect(allowed).toBe(true);
        });
    });
});