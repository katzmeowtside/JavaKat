const { UsageStore } = require('../storage/usage_store');
const { get_creator_id } = require('../ai/engine');
const { loadConfig } = require('../config_loader');
const { JsonStore } = require('../storage/json_store');

const _usageStore = new UsageStore();
const premiumStore = new JsonStore('premium_users.json');

const getUserRoles = (member, config) => {
    const roleMap = config.ROLES || {};
    const memberRoleIds = new Set(member.roles.cache.map(r => r.id));
    
    const foundRoles = new Set();
    for (const internalName in roleMap) {
        if (memberRoleIds.has(roleMap[internalName])) {
            foundRoles.add(internalName);
        }
    }
    return foundRoles;
};

const getUserCapabilities = async (userOrMember) => {
    const config = loadConfig();
    const creatorId = get_creator_id();
    
    const user = userOrMember.user || userOrMember;
    const member = userOrMember.roles ? userOrMember : null;

    let caps = {
        is_creator: false,
        limits: { chat: 0, art: 0, high_edit: 0 },
        features: new Set(),
        edit_levels: new Set()
    };

    if (user.id === creatorId) {
        caps.is_creator = true;
        caps.limits = { chat: 99999, art: 99999, high_edit: 99999 };
        caps.features = new Set(["detailed_prompts", "memory_control", "creator_features", "personality_flavor"]);
        for (let i = 1; i <= 10; i++) caps.edit_levels.add(i);
        return caps;
    }

    let roles = new Set();
    
    // Check Global Premium List
    const premiumData = premiumStore.get(user.id);
    if (premiumData) {
        const tier = premiumData.tier;
        roles.add("allowed"); 
        roles.add(tier);
    }

    // Check Server Roles (if in a guild)
    if (member && member.roles.cache) {
        const localRoles = getUserRoles(member, config);
        for (const r of localRoles) roles.add(r);
        
        // Check for specific override role ID (Creator)
        if (member.roles.cache.has("1454299292859895890")) {
             caps.is_creator = true;
             caps.limits = { chat: 99999, art: 99999, high_edit: 99999 };
             caps.features = new Set(["detailed_prompts", "memory_control", "creator_features", "personality_flavor"]);
             for (let i = 1; i <= 10; i++) caps.edit_levels.add(i);
             return caps;
        }

        // Check for Spare Change (Premium) Role
        if (member.roles.cache.has("1458476252422734072") || roles.has("sparechange") || member.roles.cache.some(r => r.name.toLowerCase() === 'overseer')) {
             caps.limits = { chat: 99999, art: 99999, high_edit: 99999 };
             caps.features = new Set(["detailed_prompts", "memory_control", "creator_features", "personality_flavor"]);
             for (let i = 1; i <= 10; i++) caps.edit_levels.add(i);
             return caps;
        }
    }
    
    // --- Legacy / Commented Out Tiers ---
    /*
    if (roles.has("awake")) {
        caps.limits = { chat: 99999, art: 99999, high_edit: 99999 };
        caps.features = new Set(["detailed_prompts", "memory_control", "creator_features", "personality_flavor"]);
        for (let i = 1; i <= 10; i++) caps.edit_levels.add(i);
        return caps;
    }

    if (roles.has("allowed")) {
        const base = config.BASE_LIMITS?.allowed || {};
        caps.limits.chat = base.chat || 20;
        caps.limits.art = base.art || 3;
        caps.limits.high_edit = base.high_edit || 1;
        caps.edit_levels.add(1).add(2).add(3);
    }
    
    const bonuses = config.BONUSES || {};
    
    if (roles.has("glitch")) {
        const b = bonuses.glitch || {};
        caps.limits.art += b.art || 0;
        caps.limits.chat += b.chat || 0;
        caps.edit_levels.add(4).add(5).add(6);
    }
    
    if (roles.has("renderer")) {
        const b = bonuses.renderer || {};
        caps.limits.art += b.art || 0;
        caps.edit_levels.add(4).add(5).add(6);
    }

    if (roles.has("overdrive")) {
        const b = bonuses.overdrive || {};
        caps.limits.art += b.art || 0;
        caps.limits.high_edit += b.high_edit || 0;
        caps.edit_levels.add(7).add(8).add(9).add(10);
    }

    if (roles.has("prompter")) {
        caps.features.add("detailed_prompts");
    }
    
    if (roles.has("witch")) {
        caps.features.add("personality_flavor");
    }
        
    if (roles.has("scrapyard")) {
        caps.features.add("creator_features");
    }
        
    if (roles.has("pullstrings")) {
        caps.features.add("memory_control");
    }
    */

    // Default / Free Tier limits
    caps.limits.chat = 999; 
    caps.limits.art = 7;    
    caps.limits.high_edit = 5; 
    for (let i = 1; i <= 10; i++) caps.edit_levels.add(i);

    return caps;
};

const checkPaywall = async (ctxOrMessage, feature, kwargs = {}) => {
    const user = ctxOrMessage.author || ctxOrMessage.user;
    const caps = await getUserCapabilities(user);
    
    if (caps.is_creator) {
        return [true, "OK"];
    }

    // --- Relaxed Paywalls ---
    // if (feature === "detailed_prompts" && !caps.features.has("detailed_prompts")) {
    //     return [false, "You need the p̷r̷o̷m̷p̷t̷e̷r̷ ✍️ role for highly detailed prompts."];
    // }

    // if (feature === "memory_control" && !caps.features.has("memory_control")) {
    //     return [false, "You need the p̷u̷l̷l̷s̷t̷r̷i̷n̷g̷s̷ 🧠 role for memory control features."];
    // }

    if (feature === "chat") {
         return [true, "OK"];
    }

    if (feature === "art") {
        const current = _usageStore.getUsage(String(user.id), feature);
        const limit = caps.limits[feature] || 0;
        
        if (current >= limit) {
            return [false, `🎨 **Daily Art Limit Reached** (${current}/${limit})\nFeed the Kat to keep creating: [CashApp](https://cash.app/$katzmeowtside) or [Venmo](https://www.venmo.com/u/tr4sh0raclek4t)\n*(Include username for premium! 🐾)*`];
        }
    }

    if (feature === "art_batch") {
        const requestedCount = kwargs.count || 1;
        if (requestedCount > 2) {
            return [false, "Batch size limit is 2 per generation."];
        }

        const currentWeekly = _usageStore.getWeeklyUsage(String(user.id), "art_batch");
        const weeklyLimit = 5; // 5 per week

        if (currentWeekly + requestedCount > weeklyLimit) {
            return [false, `🎨 **Weekly Batch Limit Reached** (${currentWeekly}/${weeklyLimit})\n*Generating multiple realities at once is taxing.* 🪙\nFeed the Kat to expand weekly horizons: [CashApp](https://cash.app/$katzmeowtside) or [Venmo](https://www.venmo.com/u/tr4sh0raclek4t)` ];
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
            return [false, `🎨 **Daily Edit Limit Reached** (${currentEdit}/${limitEdit})\nFeed the Kat to keep the pixels flowing: [CashApp](https://cash.app/$katzmeowtside) or [Venmo](https://www.venmo.com/u/tr4sh0raclek4t)\n*(Include username for premium! 🐾)*`];
        }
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