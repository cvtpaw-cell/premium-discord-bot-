const { EmbedBuilder } = require('discord.js');

const COLORS = {
  primary:  0x5865F2,
  success:  0x57F287,
  error:    0xED4245,
  warning:  0xFEE75C,
  info:     0x00B0F4,
  neutral:  0x2B2D31,
};

function embed(type = 'primary') {
  return new EmbedBuilder().setColor(COLORS[type] ?? COLORS.primary);
}

function success(description, title = null) {
  const e = embed('success').setDescription(`✅ ${description}`);
  if (title) e.setTitle(title);
  return e;
}

function error(description, title = null) {
  const e = embed('error').setDescription(`❌ ${description}`);
  if (title) e.setTitle(title);
  return e;
}

function info(description, title = null) {
  const e = embed('info').setDescription(`ℹ️ ${description}`);
  if (title) e.setTitle(title);
  return e;
}

function warn(description, title = null) {
  const e = embed('warning').setDescription(`⚠️ ${description}`);
  if (title) e.setTitle(title);
  return e;
}

// Parse bleed-style embed scripting: {embed}$v{title: ...}$v{description: ...}$v{color: ...}
function parseEmbedScript(text, variables = {}) {
  if (!text.startsWith('{embed}')) return null;

  const parts = text.replace('{embed}', '').split('$v').filter(Boolean);
  const e     = new EmbedBuilder().setColor(COLORS.primary);

  for (const part of parts) {
    const match = part.match(/^\{(\w+):\s*([\s\S]*)\}$/);
    if (!match) continue;

    const [, key, rawVal] = match;
    const val = applyVariables(rawVal.trim(), variables);

    switch (key.toLowerCase()) {
      case 'title':       e.setTitle(val); break;
      case 'description': e.setDescription(val); break;
      case 'color':       e.setColor(val.startsWith('#') ? parseInt(val.slice(1), 16) : val); break;
      case 'footer':      e.setFooter({ text: val }); break;
      case 'thumbnail':   e.setThumbnail(val); break;
      case 'image':       e.setImage(val); break;
      case 'author':      e.setAuthor({ name: val }); break;
      case 'timestamp':   if (val === 'true') e.setTimestamp(); break;
    }
  }
  return e;
}

// Replace bleed-style variables like {user.mention}, {guild.name}, etc.
function applyVariables(text, vars = {}) {
  return text.replace(/\{([^}]+)\}/g, (match, key) => {
    return vars[key] !== undefined ? vars[key] : match;
  });
}

module.exports = { embed, success, error, info, warn, parseEmbedScript, applyVariables, COLORS };
