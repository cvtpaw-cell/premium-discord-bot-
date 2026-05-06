const fs   = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const cache = new Map();

function dbPath(table) {
  return path.join(DATA_DIR, `${table}.json`);
}

function load(table) {
  if (cache.has(table)) return cache.get(table);
  const fp = dbPath(table);
  if (!fs.existsSync(fp)) fs.writeFileSync(fp, '{}', 'utf8');
  const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
  cache.set(table, data);
  return data;
}

function save(table) {
  const data = cache.get(table) || {};
  fs.writeFileSync(dbPath(table), JSON.stringify(data, null, 2), 'utf8');
}

const db = {
  // ── Guild config ──────────────────────────────────────────────
  getGuild(guildId) {
    const guilds = load('guilds');
    if (!guilds[guildId]) {
      guilds[guildId] = { prefix: ',', settings: {}, modules: {} };
      save('guilds');
    }
    return guilds[guildId];
  },
  setGuild(guildId, data) {
    const guilds = load('guilds');
    guilds[guildId] = { ...guilds[guildId], ...data };
    save('guilds');
    return guilds[guildId];
  },
  getPrefix(guildId) {
    return this.getGuild(guildId).prefix || ',';
  },
  setPrefix(guildId, prefix) {
    const guilds = load('guilds');
    if (!guilds[guildId]) guilds[guildId] = {};
    guilds[guildId].prefix = prefix;
    save('guilds');
  },

  // ── Generic key-value per guild ────────────────────────────────
  get(table, guildId, key) {
    const data = load(table);
    return data[guildId]?.[key];
  },
  set(table, guildId, key, value) {
    const data = load(table);
    if (!data[guildId]) data[guildId] = {};
    data[guildId][key] = value;
    save(table);
  },
  delete(table, guildId, key) {
    const data = load(table);
    if (data[guildId]) {
      delete data[guildId][key];
      save(table);
    }
  },
  getAll(table, guildId) {
    const data = load(table);
    return data[guildId] || {};
  },
  setAll(table, guildId, obj) {
    const data = load(table);
    data[guildId] = obj;
    save(table);
  },

  // ── Array helpers ──────────────────────────────────────────────
  push(table, guildId, key, value) {
    const data = load(table);
    if (!data[guildId]) data[guildId] = {};
    if (!Array.isArray(data[guildId][key])) data[guildId][key] = [];
    data[guildId][key].push(value);
    save(table);
  },
  pull(table, guildId, key, predicate) {
    const data = load(table);
    if (!data[guildId]?.[key]) return;
    data[guildId][key] = data[guildId][key].filter(v => !predicate(v));
    save(table);
  },
};

module.exports = db;
