const fs = require('fs');
const path = require('path');

const loadConfig = () => {
    const configPath = path.join(__dirname, '..', 'config', 'bot_config.json');
    if (fs.existsSync(configPath)) {
        return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
    return {};
};

module.exports = { loadConfig };
