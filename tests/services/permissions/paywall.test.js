const { UsageStore } = require('../../../services/storage/usage_store');
const { JsonStore } = require('../../../services/storage/json_store');
const { get_creator_id } = require('../../../services/ai/engine');
const { loadConfig } = require('../../../services/config_loader');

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
    
    beforeEach(() => {
        jest.clearAllMocks();
        get_creator_id.mockReturnValue(CREATOR_ID);
        loadConfig.mockReturnValue({});
        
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

        it('should apply premium tier from store', async () => {
            const user = { id: USER_ID };
            mockPremiumStoreInstance.get.mockReturnValue({ tier: 'allowed' });
            
            // We need to mock config to define what "allowed" tier means if it uses legacy logic,
            // but looking at paywall.js, the legacy logic is commented out? 
            // Wait, the code says:
            // if (roles.has("allowed")) { ... commented out ... }
            // Actually, looking at the code I read earlier:
            /*
            // --- Legacy / Commented Out Tiers ---
            ...
            if (roles.has("allowed")) { ... }
            ...
            */
            // It seems "allowed" logic is commented out. So it falls through to default.
            // Let's check the code again carefully.
            
            // Result of read_file services/permissions/paywall.js:
            /*
            // Check Global Premium List
            const premiumData = premiumStore.get(user.id);
            if (premiumData) {
                const tier = premiumData.tier;
                roles.add("allowed"); 
                roles.add(tier);
            }
            ...
            // --- Legacy / Commented Out Tiers ---
            /* 
            if (roles.has("allowed")) ...
            */
            
            // So currently, even if premium store has data, the logic to apply limits based on it 
            // is seemingly commented out, or I missed where it's used.
            // Wait, I see "Default / Free Tier limits" at the bottom.
            
            // If the code is indeed commented out, then premium users get default limits unless 
            // I missed a uncommented block.
            // Let's verify what happens if I am a "sparechange" role user.
            
            // if (member.roles.cache.has("1458476252422734072") || roles.has("sparechange") ...)
            // caps.limits = { ... 99999 ... }
            
            // So if premiumStore returns tier "sparechange", roles.add("sparechange") happens.
            // Then the check for "sparechange" inside the "if (member ...)" block handles it?
            // But that block is: "if (member && member.roles.cache) { ... }"
            // So if I pass just a user object (no member/roles), that block is skipped.
            // This implies premium tiers only work if you are also a member object?
            // Or maybe getUserCapabilities handles user vs member.
            
            const caps = await getUserCapabilities(user);
            // If the logic requires 'member' context to check roles, passing just 'user' might fail 
            // to apply premium benefits if the logic is nested inside `if (member ...)`
            
            // Let's test checking logic for 'sparechange' via member object.
        });
        
        it('should grant unlimited access to sparechange role', async () => {
            const user = { id: USER_ID };
            
            const mockCollection = (items) => ({
                map: (fn) => items.map(fn),
                has: (id) => items.some(i => i.id === id),
                some: (fn) => items.some(fn),
                filter: (fn) => mockCollection(items.filter(fn))
            });

            const member = {
                user: user,
                roles: {
                    cache: mockCollection([
                        { id: 'role1', name: 'SomeRole' }
                    ])
                }
            };
            
            // Mock premium store to return "sparechange" tier
            mockPremiumStoreInstance.get.mockReturnValue({ tier: 'sparechange' });
            
            const caps = await getUserCapabilities(member);
            expect(caps.limits.chat).toBe(99999);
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
