'use strict';

/**
 * The BlueShot application emoji uploader.
 * Run once before starting index.js: node emoji_uploader.js
 *
 * Scans project source files and every accessible guild's emoji catalog,
 * uploads missing emojis to this application's emoji list, and rewrites
 * recognized source references. Existing application emojis are reused.
 */

require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { Client, Events, GatewayIntentBits } = require('discord.js');

const ROOT = __dirname;
const TOKEN = process.env.TOKEN;
const APPLICATION_ID = process.env.CLIENT_ID || process.env.APPLICATION_ID;
const SOURCE_EMOJI_GUILD_ID = process.env.EMOJI_GUILD_ID;
const API = 'https://discord.com/api/v10';
const MAP_PATH = path.join(ROOT, '.emoji-map.json');
const EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.html', '.css', '.json', '.md', '.txt']);
const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'coverage']);
const SKIP_FILES = new Set(['package-lock.json', 'emoji_uploader.js', '.emoji-map.json']);

if (!TOKEN || !APPLICATION_ID) {
  console.error('[Emoji Uploader] Missing TOKEN or CLIENT_ID/APPLICATION_ID in .env.');
  process.exit(1);
}

const headers = { Authorization: `Bot ${TOKEN}`, 'Content-Type': 'application/json' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function api(method, route, body) {
  let retries = 0;
  while (true) {
    const response = await fetch(`${API}${route}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch {}
    if (response.status === 429 && retries < 5) {
      const retryValue = data?.retry_after ?? response.headers.get('retry-after');
      const retryAfter = retryValue == null ? NaN : Number(retryValue) * 1000;
      if (Number.isFinite(retryAfter) && retryAfter >= 0) {
        await sleep(retryAfter);
        retries++;
        continue;
      }
    }
    if (!response.ok) {
      const message = data?.message || text || response.statusText;
      throw new Error(`${method} ${route} failed (${response.status}): ${message}`);
    }
    return data;
  }
}

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), files);
      continue;
    }
    const full = path.join(dir, entry.name);
    if (SKIP_FILES.has(entry.name) || !EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;
    files.push(full);
  }
  return files;
}

function cleanEmojiName(value, fallback) {
  const name = String(value || fallback || 'blueshot_emoji').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 32);
  return name.length >= 2 ? name : `bs_${name}`;
}

function uniqueName(base, used) {
  let name = cleanEmojiName(base, 'blueshot_emoji');
  if (!used.has(name)) { used.add(name); return name; }
  let n = 2;
  while (true) {
    const suffix = `_${n++}`;
    const candidate = `${name.slice(0, 32 - suffix.length)}${suffix}`;
    if (!used.has(candidate)) { used.add(candidate); return candidate; }
  }
}

async function collectAccessibleEmojis() {
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  try {
    await new Promise((resolve, reject) => {
      client.once(Events.ClientReady, resolve);
      client.login(TOKEN).catch(reject);
    });

    const guilds = new Map(client.guilds.cache);
    if (SOURCE_EMOJI_GUILD_ID && !guilds.has(SOURCE_EMOJI_GUILD_ID)) {
      try {
        const guild = await client.guilds.fetch(SOURCE_EMOJI_GUILD_ID);
        guilds.set(guild.id, guild);
      } catch (error) {
        console.warn(`[Emoji Uploader] Could not access EMOJI_GUILD_ID: ${error.message}`);
      }
    }

    const emojis = new Map();
    for (const guild of guilds.values()) {
      try {
        const guildEmojis = await guild.emojis.fetch();
        for (const emoji of guildEmojis.values()) {
          emojis.set(emoji.id, {
            id: emoji.id,
            name: emoji.name,
            animated: emoji.animated
          });
        }
      } catch (error) {
        console.warn(`[Emoji Uploader] Could not read emojis from ${guild.name}: ${error.message}`);
      }
    }
    console.log(`[Emoji Uploader] Read emoji catalogs from ${guilds.size} accessible guilds.`);
    return emojis;
  } finally {
    client.destroy();
  }
}

async function downloadEmoji(id, animated) {
  const extensions = animated ? ['gif', 'png'] : ['png', 'gif', 'webp'];
  let lastError;
  for (const extension of extensions) {
    try {
      const response = await fetch(`https://cdn.discordapp.com/emojis/${id}.${extension}?size=128&quality=lossless`);
      if (!response.ok) throw new Error(`CDN returned ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length) throw new Error('Empty emoji image');
      const mime = extension === 'gif' ? 'image/gif' : extension === 'webp' ? 'image/webp' : 'image/png';
      return { bytes, mime, animated: extension === 'gif' };
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error('Could not download emoji');
}

async function main() {
  const files = walk(ROOT);
  const content = new Map();
  const sourceEmojiRefs = new Map();
  const markupPattern = /<(a?):([A-Za-z0-9_]{2,32}):(\d{17,20})>/g;

  for (const file of files) {
    let source;
    try { source = fs.readFileSync(file, 'utf8'); } catch { continue; }
    content.set(file, source);
    for (const match of source.matchAll(markupPattern)) {
      const [, animatedMark, name, id] = match;
      const current = sourceEmojiRefs.get(id) || { id, name, animated: animatedMark === 'a' };
      if (!current.name && name) current.name = name;
      if (animatedMark === 'a') current.animated = true;
      sourceEmojiRefs.set(id, current);
    }
  }

  const emojiRefs = new Map(sourceEmojiRefs);
  for (const emoji of (await collectAccessibleEmojis()).values()) {
    emojiRefs.set(emoji.id, { ...sourceEmojiRefs.get(emoji.id), ...emoji });
  }

  if (!emojiRefs.size) {
    console.log('[Emoji Uploader] No source or accessible guild emojis found. Nothing to upload.');
    return;
  }
  console.log(`[Emoji Uploader] Found ${emojiRefs.size} unique emojis across ${files.length} source files and accessible guilds.`);

  let existing = await api('GET', `/applications/${APPLICATION_ID}/emojis`);
  const existingByName = new Map((existing.items || existing || []).map(emoji => [emoji.name, emoji]));
  const usedNames = new Set(existingByName.keys());
  let savedMap = {};
  try { savedMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8')); } catch {}
  const mapping = {};
  let uploaded = 0;
  let reused = 0;
  let failed = 0;

  for (const ref of emojiRefs.values()) {
    try {
      // If this source ID was mapped before, reuse that exact application emoji if it still exists.
      const prior = savedMap[ref.id];
      let applicationEmoji = prior?.newId ? (existing.items || existing || []).find(e => e.id === prior.newId) : null;
      if (applicationEmoji) {
        reused++;
      } else {
        const baseName = cleanEmojiName(ref.name, `bs_${ref.id.slice(-6)}`);
        const matchingName = existingByName.get(baseName);
        if (matchingName) {
          applicationEmoji = matchingName;
          reused++;
        } else {
          const unique = uniqueName(baseName, usedNames);
          const asset = await downloadEmoji(ref.id, ref.animated);
          const image = `data:${asset.mime};base64,${asset.bytes.toString('base64')}`;
          applicationEmoji = await api('POST', `/applications/${APPLICATION_ID}/emojis`, { name: unique, image });
          existingByName.set(applicationEmoji.name, applicationEmoji);
          uploaded++;
          await sleep(350);
        }
      }
      mapping[ref.id] = {
        oldName: ref.name,
        newId: applicationEmoji.id,
        newName: applicationEmoji.name,
        animated: Boolean(applicationEmoji.animated ?? ref.animated)
      };
      console.log(`[Emoji Uploader] ${ref.name}:${ref.id} -> ${applicationEmoji.name}:${applicationEmoji.id}`);
    } catch (error) {
      failed++;
      console.error(`[Emoji Uploader] Failed ${ref.name}:${ref.id}: ${error.message}`);
    }
  }

  // Rewrite only source IDs successfully mapped; all other project content is left untouched.
  let changedFiles = 0;
  for (const [file, original] of content) {
    let updated = original;
    for (const [oldId, entry] of Object.entries(mapping)) {
      if (!sourceEmojiRefs.has(oldId)) continue;
      const markup = new RegExp(`<a?:[A-Za-z0-9_]{2,32}:${oldId}>`, 'g');
      updated = updated.replace(markup, `<${entry.animated ? 'a' : ''}:${entry.newName}:${entry.newId}>`);
      // Also update bare IDs in code that stores custom emoji IDs separately from their markup.
      updated = updated.replace(new RegExp(`(?<!\\d)${oldId}(?!\\d)`, 'g'), entry.newId);
    }
    if (updated !== original) {
      fs.writeFileSync(file, updated, 'utf8');
      changedFiles++;
    }
  }

  fs.writeFileSync(MAP_PATH, JSON.stringify(mapping, null, 2) + '\n', 'utf8');
  console.log('\n[Emoji Uploader] Finished.');
  console.log(`Uploaded: ${uploaded} | Reused: ${reused} | Failed: ${failed} | Files updated: ${changedFiles}`);
  console.log(`Mapping saved to ${path.basename(MAP_PATH)}.`);
  if (failed) console.warn('Some emoji assets could not be recovered/uploaded. Those source references were left unchanged.');
  if (uploaded || changedFiles) console.log('Run `node index.js` only after this script finishes successfully.');
}

main().catch(error => {
  console.error('[Emoji Uploader] Fatal error:', error.message);
  process.exitCode = 1;
});
