/**
 * Extra features: force-join 4 channels, broadcast, premium check,
 * free mode, multi-sender helpers, add/del reseller
 */
const fs = require('fs-extra');
const path = require('path');

const SETTINGS_FILE = path.join(__dirname, 'Database', 'settings.json');
const RESELLER_FILE = path.join(__dirname, 'Database', 'reseller.json');

function loadSettings() {
  try {
    return fs.readJsonSync(SETTINGS_FILE);
  } catch {
    return { freeMode: false };
  }
}
function saveSettings(s) {
  fs.writeJsonSync(SETTINGS_FILE, s, { spaces: 2 });
}
function loadResellers() {
  try {
    const d = fs.readJsonSync(RESELLER_FILE);
    return Array.isArray(d) ? d : [];
  } catch {
    return [];
  }
}
function saveResellers(list) {
  fs.writeJsonSync(RESELLER_FILE, list, { spaces: 2 });
}

function isFreeMode() {
  return !!loadSettings().freeMode;
}

/**
 * @param {object} bot
 * @param {object} deps
 * deps: { config, isOwner, premiumUsers, adminUsers, getPremiumStatus?, sessions, userSenders }
 */
function registerExtraFeatures(bot, deps) {
  const { config, isOwner } = deps;
  const channels = Array.isArray(config.FORCE_CHANNELS) ? config.FORCE_CHANNELS : [];

  function isReseller(userId) {
    const id = Number(userId);
    return loadResellers().some((r) => Number(r.id) === id);
  }

  function isAdminUser(userId) {
    const admins = Array.isArray(deps.adminUsers) ? deps.adminUsers : [];
    return admins.map(String).includes(String(userId));
  }

  /** rank: owner=3, admin=2, reseller=1, user=0 */
  function roleRank(userId) {
    if (isOwner(userId)) return 3;
    if (isAdminUser(userId)) return 2;
    if (isReseller(userId)) return 1;
    return 0;
  }

  async function checkAllChannelsJoined(userId) {
    const missing = [];
    for (const ch of channels) {
      const chatId = String(ch).startsWith('@') ? ch : '@' + String(ch).replace(/^@/, '');
      try {
        const m = await bot.getChatMember(chatId, userId);
        const ok = m && ['creator', 'administrator', 'member'].includes(m.status);
        if (!ok) missing.push(chatId);
      } catch {
        missing.push(chatId);
      }
    }
    return { ok: missing.length === 0, missing };
  }

  function forceJoinKeyboard(missing) {
    const rows = (missing || channels).map((ch) => {
      const u = String(ch).replace(/^@/, '');
      return [{ text: '📢 Join ' + u, url: 'https://t.me/' + u, style: 'primary' }];
    });
    rows.push([{ text: '✅ Main join kar chuka hoon — Verification', callback_data: 'verify_force_join', style: 'success' }]);
    return { inline_keyboard: rows };
  }

  // Override-style: helper dipanggil dari luar
  bot.__forceJoinCheck = checkAllChannelsJoined;
  bot.__forceJoinKeyboard = forceJoinKeyboard;
  bot.__isFreeMode = isFreeMode;
  bot.__isReseller = isReseller;
  bot.__roleRank = roleRank;

  // --- callback verifikasi channel ---
  bot.on('callback_query', async (q) => {
    if (!q || q.data !== 'verify_force_join') return;
    const userId = q.from.id;
    const chatId = q.message.chat.id;
    try {
      await bot.answerCallbackQuery(q.id, { text: 'Mengecek channel...' });
      const r = await checkAllChannelsJoined(userId);
      if (!r.ok) {
        await bot.sendMessage(
          chatId,
         '❌ Abhi bhi kuch channels hain jinhein join nahi kiya gaya.\nPehle 4 channels join karna zaroori hai.',
          { reply_markup: forceJoinKeyboard(r.missing) }
        );
        return;
      }
      await bot.sendMessage(chatId, '✅ Verification kamyab ho gayi! Menu kholne ke liye dobara /start type karein.');
    } catch (e) {
      console.error('verify_force_join', e.message);
    }
  });

  // --- /broadcast <pesan> owner only ---
  bot.onText(/^\/broadcast(?:\s+([\s\S]+))?$/i, async (msg, match) => {
    const chatId = msg.chat.id;
    const uid = msg.from.id;
    if (!isOwner(uid)) {
      return bot.sendMessage(chatId, '❌ Sirf bot ka owner hi is command ko use kar sakta hai.');
    }
    const text = (match && match[1] ? match[1] : '').trim();
    if (!text) {
      return bot.sendMessage(chatId, 'Format:\n/broadcast message to all users\n\nExample:\n/broadcast Hello everyone!');
    }
    const targets = new Set();
    // premium
    const prem = Array.isArray(deps.premiumUsers) ? deps.premiumUsers : [];
    for (const u of prem) if (u && u.id) targets.add(String(u.id));
    // resellers
    for (const r of loadResellers()) if (r && r.id) targets.add(String(r.id));
    // users.json if exists
    try {
      const usersPath = path.join(__dirname, 'Database', 'users.json');
      if (fs.existsSync(usersPath)) {
        const uj = fs.readJsonSync(usersPath);
        if (Array.isArray(uj)) {
          for (const x of uj) {
            if (typeof x === 'number' || typeof x === 'string') targets.add(String(x));
            else if (x && x.id) targets.add(String(x.id));
          }
        }
      }
    } catch (_) {}

    let ok = 0, fail = 0;
    await bot.sendMessage(chatId, '📣 Broadcast ke ' + targets.size + ' user...');
    for (const id of targets) {
      try {
        await bot.sendMessage(id, '📣 <b>Broadcast</b>\n\n' + text, { parse_mode: 'HTML' });
        ok++;
      } catch {
        fail++;
      }
      await new Promise((r) => setTimeout(r, 40));
    }
    await bot.sendMessage(chatId, `✅ Broadcast completed.\nSuccess: ${ok}\nFailure: ${fail}`);
  });

  // --- /cekpremium [id] ---
bot.onText(/^\/cekpremium(?:\s+(\d+))?$/i, async (msg, match) => {
  const chatId = msg.chat.id;
  const targetId = match && match[1] ? Number(match[1]) : msg.from.id;
  const prem = Array.isArray(deps.premiumUsers) ? deps.premiumUsers : [];
  const row = prem.find((u) => u && Number(u.id) === Number(targetId));
  const free = isFreeMode();

  let body = `👤 ID: <code>${targetId}</code>\n`;
  body += `🆓 Free Mode: <b>${free ? 'ON' : 'OFF'}</b>\n`;
  body += `🏅 Reseller: <b>${isReseller(targetId) ? 'HAAN' : 'NAHI'}</b>\n`;
  body += `🛡 Admin: <b>${isAdminUser(targetId) ? 'HAAN' : 'NAHI'}</b>\n`;
  body += `👑 Owner: <b>${isOwner(targetId) ? 'HAAN' : 'NAHI'}</b>\n`;

  if (row && row.expiresAt) {
    const exp = new Date(row.expiresAt);
    const active = exp > new Date();

    body += `⭐ Premium: <b>${active ? 'ACTIVE' : 'KHATAM'}</b>\n`;
    body += `📅 Expired: ${exp.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta'
    })} WIB`;
  } else {
    body += `⭐ Premium: <b>NAHI</b>`;
  }

  await bot.sendMessage(chatId, body, { parse_mode: 'HTML' });
});


// --- /freemode on|off ---
bot.onText(/^\/freemode(?:\s+(on|off))?$/i, async (msg, match) => {
  const chatId = msg.chat.id;

  if (!isOwner(msg.from.id)) {
    return bot.sendMessage(
      chatId,
      '❌ Sirf bot ka owner hi is command ko use kar sakta hai.'
    );
  }

  const arg = match && match[1] ? match[1].toLowerCase() : '';

  if (!arg) {
    return bot.sendMessage(
      chatId,
      `Free Mode abhi: <b>${isFreeMode() ? 'ON' : 'OFF'}</b>\n\n/freemode on\n/freemode off`,
      { parse_mode: 'HTML' }
    );
  }

  const s = loadSettings();
  s.freeMode = arg === 'on';
  saveSettings(s);

  await bot.sendMessage(
    chatId,
    `✅ Free Mode set kar diya gaya: <b>${s.freeMode ? 'ON' : 'OFF'}</b>`,
    { parse_mode: 'HTML' }
  );
});


// --- /addreseller <id> ---
bot.onText(/^\/addreseller(?:\s+(\d+))?$/i, async (msg, match) => {
  const chatId = msg.chat.id;
  const uid = msg.from.id;

  if (!isOwner(uid) && roleRank(uid) < 2) {
    return bot.sendMessage(
      chatId,
      '❌ Sirf owner / admin reseller add kar sakta hai.'
    );
  }

  if (!match || !match[1]) {
    return bot.sendMessage(
      chatId,
      'Format: /addreseller <telegram_id>'
    );
  }

  const id = Number(match[1]);
  const list = loadResellers();

  if (list.some((r) => Number(r.id) === id)) {
    return bot.sendMessage(chatId, 'Ye user pehle se reseller hai.');
  }

  list.push({
    id,
    addedBy: uid,
    at: new Date().toISOString()
  });

  saveResellers(list);

  await bot.sendMessage(
    chatId,
    `✅ Reseller add kar diya gaya: <code>${id}</code>`,
    { parse_mode: 'HTML' }
  );

  try {
    await bot.sendMessage(
      id,
      '🎉 Aap ko <b>RESELLER</b> bana diya gaya hai.',
      { parse_mode: 'HTML' }
    );
  } catch (_) {}
});

  // --- /delreseller <id> — sirf zyada rank wala ya owner ---
bot.onText(/^\/delreseller(?:\s+(\d+))?$/i, async (msg, match) => {
  const chatId = msg.chat.id;
  const uid = msg.from.id;

  if (!match || !match[1]) {
    return bot.sendMessage(chatId, 'Format: /delreseller <telegram_id>');
  }

  const targetId = Number(match[1]);
  const myRank = roleRank(uid);
  const targetRank = roleRank(targetId);

  // Owner hamesha kar sakta hai. Iske ilawa rank target se zyada hona chahiye.
  // Reseller = 1, Admin = 2
  if (!isOwner(uid)) {
    if (myRank <= targetRank) {
      return bot.sendMessage(
        chatId,
        '❌ Sirf zyada rank wala / bot owner is reseller ko delete kar sakta hai.'
      );
    }
  }

  let list = loadResellers();
  const before = list.length;

  list = list.filter((r) => Number(r.id) !== targetId);

  if (list.length === before) {
    return bot.sendMessage(
      chatId,
      '❌ Ye ID reseller ki list mein nahi hai.'
    );
  }

  saveResellers(list);

  await bot.sendMessage(
    chatId,
    `✅ Reseller delete kar diya gaya: <code>${targetId}</code>`,
    { parse_mode: 'HTML' }
  );
});

  // --- /listreseller ---
bot.onText(/^\/listreseller$/i, async (msg) => {
  const chatId = msg.chat.id;

  if (roleRank(msg.from.id) < 2 && !isOwner(msg.from.id)) {
    return bot.sendMessage(chatId, '❌ Sirf admin/owner ke liye hai.');
  }

  const list = loadResellers();

  if (!list.length) {
    return bot.sendMessage(chatId, '❌ Koi reseller nahi hai.');
  }

  const body = list
    .map((r, i) => `${i + 1}. <code>${r.id}</code>`)
    .join('\n');

  await bot.sendMessage(
    chatId,
    '📋 <b>Reseller List</b>\n' + body,
    { parse_mode: 'HTML' }
  );
});

console.log('[features_extra] registered: force-join, broadcast, cekpremium, freemode, reseller');
}

module.exports = {
  registerExtraFeatures,
  isFreeMode,
  loadSettings,
  saveSettings,
  loadResellers,
};
