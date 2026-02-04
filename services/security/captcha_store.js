const pendingCaptchas = new Map();

// Cleanup every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [key, value] of pendingCaptchas.entries()) {
        if (now > value.expiresAt) {
            pendingCaptchas.delete(key);
        }
    }
}, 5 * 60 * 1000);

function saveCaptcha(userId, answer, roleId) {
    pendingCaptchas.set(userId, {
        answer,
        roleId,
        expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes to solve
    });
}

function getCaptcha(userId) {
    return pendingCaptchas.get(userId);
}

function deleteCaptcha(userId) {
    pendingCaptchas.delete(userId);
}

module.exports = {
    saveCaptcha,
    getCaptcha,
    deleteCaptcha
};
