const { JsonStore } = require('./json_store');
const { DateTime } = require('luxon'); // Using luxon for date/time handling

class UsageStore {
    constructor(options = {}) {
        // Stores usage data in data/cogs_data/user_usage.json
        this.db = new JsonStore("user_usage.json", options);
    }

    _getTodayStr() {
        return DateTime.utc().toFormat("yyyy-MM-dd");
    }

    _getWeekStr() {
        // Return current week as yyyy-WW
        return DateTime.utc().toFormat("yyyy-WW");
    }

    getUsage(userId, feature) {
        const today = this._getTodayStr();
        const userData = this.db.get(userId, {});
        
        if (userData.date !== today) {
            return 0;
        }
        
        return userData[feature] || 0;
    }

    getWeeklyUsage(userId, feature) {
        const week = this._getWeekStr();
        const userData = this.db.get(userId, {});
        
        if (userData.week !== week) {
            return 0;
        }
        
        return userData[`weekly_${feature}`] || 0;
    }

    incrementUsage(userId, feature) {
        const today = this._getTodayStr();
        const week = this._getWeekStr();
        let userData = this.db.get(userId, {});

        // Reset Daily
        if (userData.date !== today) {
            userData.date = today;
            userData.chat = 0;
            userData.art = 0;
            userData.art_batch = 0;
            userData.high_edit = 0;
        }

        // Reset Weekly
        if (userData.week !== week) {
            userData.week = week;
            userData.weekly_art_batch = 0;
        }

        userData[feature] = (userData[feature] || 0) + 1;
        userData[`weekly_${feature}`] = (userData[`weekly_${feature}`] || 0) + 1;
        
        this.db.set(userId, userData);
    }
}

module.exports = { UsageStore };
