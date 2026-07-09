import qrcode from "qrcode-terminal";
import { createWhatsAppClient, destroyClient, wireConnectionState } from "./whatsapp.js";

const client = createWhatsAppClient();
wireConnectionState(client);

client.on("qr", (qr) => {
  qrcode.generate(qr, { small: true });
});

client.on("ready", () => {
  console.log("WhatsApp authenticated and ready. You can stop this process with Ctrl+C.");
});

process.on("SIGINT", async () => {
  await destroyClient(client);
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await destroyClient(client);
  process.exit(0);
});

await client.initialize();
