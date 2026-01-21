const fs = require('fs');
const path = require('path');

const logFilePath = path.join(__dirname, '..', '..', 'bot.log');

function logError(error, context = '') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [ERROR] ${context}\n${error.stack || error}\n\n`;
    
    console.error(logMessage);
    
    fs.appendFile(logFilePath, logMessage, (err) => {
        if (err) console.error('Failed to write to log file:', err);
    });
}

function logInfo(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [INFO] ${message}\n`;
    
    console.log(logMessage);
    
    fs.appendFile(logFilePath, logMessage, (err) => {
        if (err) console.error('Failed to write to log file:', err);
    });
}

module.exports = {
    logError,
    logInfo
};

