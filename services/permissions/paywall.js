const { UsageStore } = require('../storage/usage_store');
const { get_creator_id } = require('../ai/engine');
const { JsonStore } = require('../storage/json_store');

const _usageStore = new UsageStore();
const premiumStore = new JsonStore('premium_users.json');

const getUserCapabilities = async (userOrMember) => {
    const creatorId = get_creator_id();
    
    const user = userOrMember.user || userOrMember;
    const member = userOrMember.roles ? userOrMember : null;

    let caps = {
        is_creator: false,
        limits: { chat: 999, art: 7, high_edit: 5 },
        features: new Set(),
        edit_levels: new Set()
    };

    // Initialize default edit levels
    for (let i = 1; i <= 10; i++) caps.edit_levels.add(i);

    if (user.id === creatorId) {
        caps.is_creator = true;
        caps.limits = { chat: 99999, art: 99999, high_edit: 99999 };
        caps.features = new Set(["detailed_prompts", "memory_control", "creator_features", "personality_flavor", "voice_access"]);
        return caps;
    }

    // Check for specific Premium Role (Spare Change)
    if (member && member.roles.cache) {
        if (member.roles.cache.has("1458476252422734072")) {
             caps.limits = { chat: 99999, art: 99999, high_edit: 99999 };
             caps.features = new Set(["detailed_prompts", "memory_control", "creator_features", "personality_flavor", "voice_access"]);
             return caps;
        }
    }

    return caps;
};

const checkPaywall = async (ctxOrMessage, feature, kwargs = {}) => {
    const user = ctxOrMessage.author || ctxOrMessage.user;
    const caps = await getUserCapabilities(user);
    
    if (caps.is_creator) {
        return [true, "OK"];
    }

    if (feature === "chat") {
         return [true, "OK"];
    }

    if (feature === "art") {
        const current = _usageStore.getUsage(String(user.id), feature);
        const limit = caps.limits[feature] || 0;
        
        if (current >= limit) {
            return [false, `🎨 **Daily Art Limit Reached** (${current}/${limit}).` ];
        }
    }

    if (feature === "art_batch") {
        const requestedCount = kwargs.count || 1;
        if (requestedCount > 2) {
            return [false, "Batch size limit is 2 per generation."];
        }

        const currentWeekly = _usageStore.getWeeklyUsage(String(user.id), "art_batch");
        const weeklyLimit = 5; 

        if (currentWeekly + requestedCount > weeklyLimit) {
            return [false, `🎨 **Weekly Batch Limit Reached** (${currentWeekly}/${weeklyLimit})` ];
        }
    }

    if (feature === "art_edit") {
        const level = kwargs.edit_level || 1;
        
        if (level < 1 || level > 10) {
            return [false, "Invalid edit level. Must be 1-10."];
        }
        
        const currentEdit = _usageStore.getUsage(String(user.id), "high_edit");
        const limitEdit = caps.limits.high_edit || 0;
        
        if (currentEdit >= limitEdit) {
            return [false, `🎨 **Daily Edit Limit Reached** (${currentEdit}/${limitEdit}).` ];
        }
    }
    if (feature === "voice") {
        if (caps.is_creator) {
            return [true, "OK"];
        }
        return [false, "🎙️ **Developer Only**: This feature is currently restricted to the bot developer."];
    }

    return [true, "OK"];
};

const recordUsage = (userId, feature) => {
    _usageStore.incrementUsage(String(userId), feature);
};

module.exports = {
    getUserCapabilities,
    checkPaywall,
    recordUsage,
};
