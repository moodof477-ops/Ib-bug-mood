/**
 * Rich Message layer (telekaf) — kompatibel node-telegram-bot-api
 */
const { Telegraf, RichMessage } = require('@icanseeuanywhere/telekaf');
const { RichHTMLBuilder: HTML } = RichMessage;

function nl2br(t) {
  return String(t == null ? '' : t).split(String.fromCharCode(10)).join('<br/>');
}

function buildRichFromText(text) {
  const h = new HTML();
  h.raw('<p>' + nl2br(text) + '</p>');
  return h.build();
}

function withMarkup(opts) {
  const extra = {};
  if (opts && opts.reply_markup) extra.reply_markup = opts.reply_markup;
  if (opts && opts.reply_to_message_id) {
    extra.reply_parameters = { message_id: opts.reply_to_message_id };
  }
  return extra;
}

function createRichBot(token) {
  const tg = new Telegraf(token);
  const textHandlers = [];
  const eventHandlers = {};

  const api = {
    telegram: tg.telegram,
    telegraf: tg,

    sendMessage(chatId, text, opts = {}) {
      return tg.telegram
        .sendRichMessage(chatId, buildRichFromText(text), withMarkup(opts))
        .catch(() =>
          tg.telegram.sendMessage(chatId, String(text).replace(/<[^>]+>/g, ''), {
            parse_mode: opts.parse_mode,
            reply_markup: opts.reply_markup,
            reply_to_message_id: opts.reply_to_message_id,
          })
        );
    },

    sendPhoto(chatId, photo, opts = {}) {
      const h = new HTML();
      const src = typeof photo === 'string' ? photo : '';
      if (src && /^https?:\/\//i.test(src)) h.slideshow('<img src="' + src + '"/>');
      else if (src && !src.startsWith('/') && src.length > 5) {
        // file_id or local — fallback native
        return tg.telegram.sendPhoto(chatId, photo, {
          caption: opts.caption,
          parse_mode: opts.parse_mode,
          reply_markup: opts.reply_markup,
        }).catch(() => api.sendMessage(chatId, opts.caption || 'photo', opts));
      }
      if (opts.caption) h.raw('<p>' + nl2br(opts.caption) + '</p>');
      return tg.telegram
        .sendRichMessage(chatId, h.build(), withMarkup(opts))
        .catch(() =>
          tg.telegram.sendPhoto(chatId, photo, {
            caption: opts.caption,
            parse_mode: opts.parse_mode,
            reply_markup: opts.reply_markup,
          })
        );
    },

    sendVideo(chatId, video, opts = {}) {
      const h = new HTML();
      if (typeof video === 'string' && /^https?:\/\//i.test(video)) h.video(video);
      if (opts.caption) h.raw('<p>' + nl2br(opts.caption) + '</p>');
      return tg.telegram
        .sendRichMessage(chatId, h.build(), withMarkup(opts))
        .catch(() => tg.telegram.sendVideo(chatId, video, opts || {}));
    },

    sendAudio(chatId, audio, opts = {}) {
      return tg.telegram.sendAudio(chatId, audio, opts || {}).catch(() =>
        api.sendMessage(chatId, (opts && opts.caption) || 'audio')
      );
    },
    sendDocument(chatId, doc, opts = {}) {
      return tg.telegram.sendDocument(chatId, doc, opts || {});
    },
    sendChatAction(chatId, action) {
      return tg.telegram.sendChatAction(chatId, action);
    },
    answerCallbackQuery(id, opts) {
      if (opts == null) return tg.telegram.answerCbQuery(id).catch(() => {});
      if (typeof opts === 'string') return tg.telegram.answerCbQuery(id, opts).catch(() => {});
      return tg.telegram.answerCbQuery(id, opts.text || '', !!(opts.show_alert || opts.showAlert)).catch(() => {});
    },
    getChatMember(chatId, userId) {
      return tg.telegram.getChatMember(chatId, userId);
    },
    getMe() { return tg.telegram.getMe(); },
    deleteMessage(chatId, messageId) {
      return tg.telegram.deleteMessage(chatId, messageId).catch(() => {});
    },
    editMessageText(text, opts = {}) {
      return tg.telegram
        .editMessageText(opts.chat_id, opts.message_id, opts.inline_message_id, text, opts)
        .catch(() => api.sendMessage(opts.chat_id, text, { reply_markup: opts.reply_markup, parse_mode: opts.parse_mode }));
    },
    editMessageCaption(caption, opts = {}) {
      return tg.telegram
        .editMessageCaption(opts.chat_id, opts.message_id, opts.inline_message_id, caption, opts)
        .catch(() =>
          tg.telegram.editMessageText(opts.chat_id, opts.message_id, undefined, caption, opts)
            .catch(() =>
              tg.telegram.deleteMessage(opts.chat_id, opts.message_id).catch(() => {}).then(() =>
                api.sendMessage(opts.chat_id, caption, { reply_markup: opts.reply_markup, parse_mode: opts.parse_mode })
              )
            )
        );
    },
    editMessageReplyMarkup(markup, opts = {}) {
      return tg.telegram.editMessageReplyMarkup(opts.chat_id, opts.message_id, opts.inline_message_id, markup).catch(() => {});
    },

    onText(re, fn) { textHandlers.push({ re, fn }); },
    on(event, fn) {
      if (!eventHandlers[event]) eventHandlers[event] = [];
      eventHandlers[event].push(fn);
    },

    sendRich(chatId, built, extra = {}) {
      return tg.telegram.sendRichMessage(chatId, built, extra).catch((err) => {
        console.error('[sendRich]', err && (err.response && err.response.description || err.message) || err);
        throw err;
      });
    },
    HTML,
    RichMessage,

    _launch() {
      tg.on('callback_query', async (ctx) => {
        for (const fn of eventHandlers['callback_query'] || []) {
          try { await fn(ctx.callbackQuery); } catch (e) { console.error('[cb]', e.message); }
        }
      });
      tg.on('message', async (ctx) => {
        const msg = ctx.message;
        if (!msg) return;
        if (msg.text) {
          for (const item of textHandlers) {
            const match = msg.text.match(item.re);
            if (match) {
              try { await item.fn(msg, match); } catch (e) { console.error('[onText]', e.message); }
              return;
            }
          }
        }
        for (const fn of eventHandlers['message'] || []) {
          try { await fn(msg); } catch (e) { console.error('[msg]', e.message); }
        }
      });
      // Global error handler — polling ko crash hone se rokta hai
      tg.catch((err, ctx) => {
        console.error('[BXT] telegraf error:', err && err.message ? err.message : err);
      });

      const doLaunch = () => {
        // NOTE: tg.launch() ka promise sirf tab resolve hota hai jab polling STOP ho.
        // Isliye await/then mat karo — warna telekaf 90s baad timeout dega.
        tg.launch({
          dropPendingUpdates: true,
          allowedUpdates: ['message', 'callback_query', 'edited_message'],
          polling: { timeout: 30 }
        }).catch((e) => {
          console.error('[BXT] launch stopped:', e && e.message ? e.message : e);
          setTimeout(doLaunch, 5000);
        });
        console.log('[BXT] Rich Message (telekaf) polling started');
      };

      doLaunch();

      // Health check har 60s — agar Telegram se cut jaye to restart
      setInterval(async () => {
        try { await tg.telegram.getMe(); } catch (e) {
          console.error('[BXT] health check failed, restarting polling:', e.message);
          try { tg.stop(); } catch (_) {}
          setTimeout(doLaunch, 3000);
        }
      }, 60000);

      process.once('SIGINT', () => { try { tg.stop('SIGINT'); } catch(_){} });
      process.once('SIGTERM', () => { try { tg.stop('SIGTERM'); } catch(_){} });

      return Promise.resolve();
    },
  };
  return api;
}

module.exports = { createRichBot, HTML, RichMessage };
