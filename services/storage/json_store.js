const fs = require('fs');
const path = require('path');
const { logError } = require('../logging/file_logger');

class JsonStore {
    constructor(filename) {
        this.dataDir = path.join(__dirname, '..', 'cogs_data'); // Adjusted path from python version
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
        this.filePath = path.join(this.dataDir, filename);
        this._data = {};
        this.load();
    }

    load() {
        if (fs.existsSync(this.filePath)) {
            try {
                this._data = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
            } catch (e) {
                logError(e, `Error loading JSON from ${this.filePath}`);
                this._data = {};
            }
        } else {
            this._data = {};
        }
    }

    save() {
        fs.writeFileSync(this.filePath, JSON.stringify(this._data, null, 2), 'utf-8');
    }

    get(key, defaultValue = null) {
        return this._data[String(key)] !== undefined ? this._data[String(key)] : defaultValue;
    }

    set(key, value) {
        this._data[String(key)] = value;
        this.save();
    }

    delete(key) {
        if (Object.prototype.hasOwnProperty.call(this._data, String(key))) {
            delete this._data[String(key)];
            this.save();
        }
    }

    all() {
        return this._data;
    }
}

module.exports = { JsonStore };
