const speech = require("@google-cloud/speech");

async function test() {
  const client = new speech.SpeechClient();
  console.log("Auth success");
}

test();
