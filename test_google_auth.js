const speech = require("@google-cloud/speech");
const { logInfo } = require('./services/logging/file_logger');

async function test() {
  const client = new speech.SpeechClient();
  logInfo("Auth success", "Auth Test");
}

test();
