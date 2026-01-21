const { JsonStore } = require('./json_store');
const { DateTime } = require('luxon'); // Using luxon for date/time handling

class UsageStore {
    constructor() {
        // Stores usage data in data/cogs_data/user_usage.json
        this.db = new JsonStore("user_usage.json");
    }

    _getTodayStr() {
        return DateTime.utc().toFormat("yyyy-MM-dd");
    }

    getUsage(userId, feature) {
        const today = this._getTodayStr();
        const userData = this.db.get(userId, {});
        
        if (userData.date !== today) {
            return 0;
        }
        
        return userData[feature] || 0;
    }

    incrementUsage(userId, feature) {
        const today = this._getTodayStr();
        let userData = this.db.get(userId, {});

        if (userData.date !== today) {
            userData = {
                date: today,
                chat: 0,
                art: 0
            };
        }

        const currentVal = userData[feature] || 0;
        userData[feature] = currentVal + 1;
        
        this.db.set(userId, userData);
    }
}

module.exports = { UsageStore };
