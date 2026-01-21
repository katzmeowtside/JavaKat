const { UsageStore } = require('../storage/usage_store');
const { get_creator_id } = require('../ai/engine');
const { loadConfig } = require('../config_loader');

const _usageStore = new UsageStore();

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

const getUserCapabilities = async (user) => {
    const config = loadConfig();
    const creatorId = get_creator_id();
    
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
    // Assuming user is always a GuildMember for now, for DMs it would need a different approach
    // or to check mutual guilds.
    if (user.roles && user.roles.cache) { // Check if it's a GuildMember
        roles = getUserRoles(user, config);
        
        // Check for specific override role ID
        if (user.roles.cache.has("1454299292859895890")) {
             caps.is_creator = true;
             caps.limits = { chat: 99999, art: 99999, high_edit: 99999 };
             caps.features = new Set(["detailed_prompts", "memory_control", "creator_features", "personality_flavor"]);
             for (let i = 1; i <= 10; i++) caps.edit_levels.add(i);
             return caps;
        }
    }
    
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

    return caps;
};

const checkPaywall = async (ctxOrMessage, feature, kwargs = {}) => {
    const user = ctxOrMessage.author || ctxOrMessage.user;
    const caps = await getUserCapabilities(user);
    
    if (caps.is_creator) {
        return [true, "OK"];
    }

    if (feature === "detailed_prompts" && !caps.features.has("detailed_prompts")) {
        return [false, "You need the p̷r̷o̷m̷p̷t̷e̷r̷ ✍️ role for highly detailed prompts."];
    }

    if (feature === "memory_control" && !caps.features.has("memory_control")) {
        return [false, "You need the p̷u̷l̷l̷s̷t̷r̷i̷n̷g̷s̷ 🧠 role for memory control features."];
    }

    if (feature === "chat" || feature === "art") {
        const current = _usageStore.getUsage(String(user.id), feature);
        const limit = caps.limits[feature] || 0;
        if (current >= limit) {
            return [false, `Daily ${feature} limit reached (${current}/${limit}). Upgrade your tier for more!`];
        }
    }

    if (feature === "art_edit") {
        const level = kwargs.edit_level || 1;
        if (!caps.edit_levels.has(level) && (level < 1 || level > 10)) {
            return [false, "Invalid edit level. Must be 1-10."];
        }
        
        if (level >= 7 && level <= 10) {
            const currentHigh = _usageStore.getUsage(String(user.id), "high_edit");
            const limitHigh = caps.limits.high_edit || 0;
            if (currentHigh >= limitHigh) {
                return [false, `Daily high-level edit limit reached (${currentHigh}/${limitHigh}).`];
            }
        } else if (level >= 4 && level <= 6) {
            if (!caps.edit_levels.has(level)) {
                return [false, "You need g̷l̷i̷t̷c̷h̷ ⚡ or r̷e̷n̷d̷e̷r̷e̷r̷ 🎨 for mid-level edits (4-6)."];
            }
        } else { // Low level (1-3)
            if (!caps.edit_levels.has(level)) {
                return [false, "You do not have access to these edit levels."];
            }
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
