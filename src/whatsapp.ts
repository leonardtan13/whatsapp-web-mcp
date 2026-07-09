import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pkg from "whatsapp-web.js";

const { Client, LocalAuth } = pkg;

export type WhatsAppClient = InstanceType<typeof Client>;
const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function puppeteerBrowserConfig() {
  const executablePath = process.env.WHATSAPP_CHROME_PATH;
  const channel = process.env.WHATSAPP_PUPPETEER_CHANNEL;

  if (executablePath) {
    return { executablePath };
  }

  if (channel) {
    return { channel };
  }

  return process.platform === "darwin" ? { channel: "chrome" } : {};
}

export type ConnectionState = {
  ready: boolean;
  initializing: boolean;
  authenticated: boolean;
  lastQrAt: string | null;
  lastError: string | null;
  state: string | null;
};

export const connectionState: ConnectionState = {
  ready: false,
  initializing: false,
  authenticated: false,
  lastQrAt: null,
  lastError: null,
  state: null,
};

function defaultAuthPath(): string {
  return join(projectRoot, ".wwebjs_auth");
}

export function createWhatsAppClient(): WhatsAppClient {
  return new Client({
    authStrategy: new LocalAuth({
      dataPath: process.env.WHATSAPP_AUTH_PATH ?? defaultAuthPath(),
      clientId: process.env.WHATSAPP_CLIENT_ID || undefined,
    }),
    puppeteer: {
      headless: process.env.WHATSAPP_HEADLESS !== "false",
      ...puppeteerBrowserConfig(),
      args: process.env.WHATSAPP_PUPPETEER_NO_SANDBOX === "true"
        ? ["--no-sandbox", "--disable-setuid-sandbox"]
        : [],
    },
    takeoverOnConflict: process.env.WHATSAPP_TAKEOVER_ON_CONFLICT === "true",
  });
}

export function markInitializing(): void {
  connectionState.initializing = true;
  connectionState.ready = false;
  connectionState.lastError = null;
  connectionState.state = "INITIALIZING";
}

export function markInitializeFailed(error: unknown): void {
  connectionState.initializing = false;
  connectionState.ready = false;
  connectionState.lastError = error instanceof Error ? error.message : String(error);
  connectionState.state = "INITIALIZE_FAILED";
}

export function wireConnectionState(client: WhatsAppClient): void {
  client.on("qr", () => {
    connectionState.initializing = false;
    connectionState.ready = false;
    connectionState.lastQrAt = new Date().toISOString();
    console.error("WhatsApp QR required. Run `npm run auth` and scan the QR code.");
  });

  client.on("authenticated", () => {
    connectionState.authenticated = true;
    console.error("WhatsApp authenticated.");
  });

  client.on("ready", () => {
    connectionState.initializing = false;
    connectionState.ready = true;
    connectionState.lastError = null;
    console.error("WhatsApp ready.");
  });

  client.on("auth_failure", (message) => {
    connectionState.initializing = false;
    connectionState.ready = false;
    connectionState.authenticated = false;
    connectionState.lastError = String(message);
    console.error("WhatsApp authentication failed:", message);
  });

  client.on("change_state", (state) => {
    connectionState.state = String(state);
    console.error("WhatsApp state changed:", state);
  });

  client.on("disconnected", (reason) => {
    connectionState.initializing = false;
    connectionState.ready = false;
    connectionState.state = "DISCONNECTED";
    connectionState.lastError = String(reason);
    console.error("WhatsApp disconnected:", reason);
  });
}

export async function destroyClient(client: WhatsAppClient): Promise<void> {
  try {
    await client.destroy();
  } catch (error) {
    console.error("Failed to destroy WhatsApp client:", error);
  }
}
