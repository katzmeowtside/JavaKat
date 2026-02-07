const fs = require('fs');
const path = require('path');

const logFilePath = path.join(__dirname, '..', '..', 'bot_logs.jsonl');
const recentErrors = [];

/**
 * Writes a structured log entry to the log file.
 * @param {string} level - Log level (INFO, WARN, ERROR)
 * @param {any} data - Message or Error object
 * @param {string} context - Optional context string
 */
function writeToLog(level, data, context = '') {
    const timestamp = new Date().toISOString();
    const logEntry = {
        timestamp,
        level,
        context,
    };

    if (data instanceof Error) {
        logEntry.message = data.message;
        logEntry.stack = data.stack;
        logEntry.name = data.name;
    } else if (typeof data === 'object' && data !== null) {
        logEntry.message = data.message || 'Structured data';
        logEntry.data = data;
    } else {
        logEntry.message = String(data);
    }

    try {
        fs.appendFileSync(logFilePath, JSON.stringify(logEntry) + '\n');
    } catch (err) {
        // Fallback or ignore if file system fails
    }

    if (level === 'ERROR') {
        recentErrors.unshift({ timestamp, context, error: logEntry.message });
        if (recentErrors.length > 5) recentErrors.pop();
    }
}

function logError(error, context = '') {
    writeToLog('ERROR', error, context);
}

function logInfo(message, context = '') {
    writeToLog('INFO', message, context);
}

function logWarn(message, context = '') {
    writeToLog('WARN', message, context);
}

function getRecentErrors() {
    return recentErrors;
}

module.exports = {
    logError,
    logInfo,
    logWarn,
    getRecentErrors
};