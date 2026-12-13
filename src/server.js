
import express from "express";
import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_ID = process.env.PHONE_NUMBER_ID;
const VERSION = process.env.GRAPH_API_VERSION || "v22.0";
const BOT = "14K VISION BOT";

async function sendText(to, body) {
  const url = `https://graph.facebook.com/${VERSION}/${PHONE_ID}/messages`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body }
    })
  });

  if (!response.ok) {
    console.error("WhatsApp error:", await response.text());
  }
}

const menu = `⚡ ${BOT} ⚡

Commands:
1. menu - Show commands
2. ping - Check bot status
3. time - Nigeria time
4. owner - Bot information
5. help - Bot help

📷 MEDIA SAVER
Send an ordinary image or video directly to the bot to save it.

View Once media is not supported.`;

async function saveMedia(message) {
  const kind = message.type;
  const media = message[kind];

  if (!media?.id) return;

  if (media.view_once || message.view_once) {
    await sendText(message.from,
      "View Once media cannot be saved.");
    return;
  }

  const metadata = await fetch(
    `https://graph.facebook.com/${VERSION}/${media.id}`,
    { headers: { Authorization: `Bearer ${TOKEN}` } }
  );

  if (!metadata.ok) {
    await sendText(message.from, "Could not access that media.");
    return;
  }

  const info = await metadata.json();

  if (info.file_size > 16 * 1024 * 1024) {
    await sendText(message.from, "File is too large. Maximum 16 MB.");
    return;
  }

  const download = await fetch(info.url, {
    headers: { Authorization: `Bearer ${TOKEN}` }
  });

  if (!download.ok) {
    await sendText(message.from, "Download failed. Try again.");
    return;
  }

  const data = Buffer.from(await download.arrayBuffer());

  if (data.length > 16 * 1024 * 1024) {
    await sendText(message.from, "File is too large.");
    return;
  }

  const extensions = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/3gpp": ".3gp"
  };

  const ext = extensions[media.mime_type] || ".media";
  const folder = path.resolve("media");

  await fs.mkdir(folder, { recursive: true });

  const filename = `${Date.now()}${ext}`;

  await fs.writeFile(
    path.join(folder, filename),
    data
  );

  await sendText(message.from,
    `✅ Your media was saved!\\nFile: ${filename}`);
}

async function handleMessage(message) {
  const from = message.from;
  if (!from) return;

  if (message.type === "image" ||
      message.type === "video") {
    await saveMedia(message);
    return;
  }

  const text = (message.text?.body || "")
    .trim().toLowerCase();

  let reply;

  switch (text) {
    case "menu":
    case "help":
      reply = menu;
      break;

    case "ping":
      reply = "🏓 14K VISION BOT is online!";
      break;

    case "time":
      reply = new Date().toLocaleString(
        "en-NG",
        { timeZone: "Africa/Lagos" }
      ) + " WAT";
      break;

    case "owner":
      reply = "👑 14K VISION BOT\\nVersion 1.1";
      break;

    default:
      reply = "Unknown command. Send MENU to see commands.";
  }

  await sendText(from, reply);
}

app.get("/webhook", (req, res) => {
  if (
    req.query["hub.mode"] === "subscribe" &&
    req.query["hub.verify_token"] === VERIFY_TOKEN
  ) {
    return res.send(req.query["hub.challenge"]);
  }

  res.sendStatus(403);
});

app.post("/webhook", (req, res) => {
  res.sendStatus(200);

  (async () => {
    for (const entry of req.body.entry || []) {
      for (const change of entry.changes || []) {
        for (const message of change.value.messages || []) {
          await handleMessage(message);
        }
      }
    }
  })().catch(console.error);
});

app.get("/", (req, res) => {
  res.send("14K VISION BOT is running!");
});

app.listen(PORT, () => {
  console.log("14K VISION BOT started!");
});
