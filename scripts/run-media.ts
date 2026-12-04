import { processVoiceFile, processPhotoFile } from "../server/media";
console.log(JSON.stringify(await processPhotoFile("samples/test-chit.png", "CUS-042"), null, 1));
console.log(JSON.stringify(await processVoiceFile("samples/test-voice.wav", "CUS-042"), null, 1));
