const { PermissionFlagsBits, AuditLogEvent } = require('discord.js');
const db = require('../../database/db');
const { success, error, embed } = require('../../utils/embed');
const { HIERARCHY_SAFE, BOT_ABOVE } = require('../../utils/permissions');
const { parseDuration, formatDuration } = require('../../utils/duration');

// ── Shared helpers ────────────────────────────────────────────────────────────

async function getTarget(message, args) {
  const raw = args[0];
  if (!raw) return null;
  const id = raw.replace(/[<@!>]/g, '');
  return message.guild.members.fetch(id).catch(() => null);
}

async function logAction(guild, action, mod, target, reason, duration = null) {
  const logChannel = guild.channels.cache.find(c => c.name === 'jail-log');
  if (!logChannel) return;

  const e = embed('neutral')
    .setTitle(`🔨 ${action}`)
    .addFields(
      { name: 'User',      value: `${target.user?.tag || target.tag} (${target.user?.id || target.id})`, inline: true },
      { name: 'Moderator', value: `${mod.user?.tag || mod.tag}`, inline: true },
      { name: 'Reason',    value: reason || 'No reason provided' },
    )
    .setTimestamp();
  if (duration) e.addFields({ name: 'Duration', value: duration, inline: true });

  logChannel.send({ embeds: [e] }).catch(() => {});
}

async function sendInvokeDM(guild, target, command, reason) {
  const custom = db.get('invoke', guild.id, `${command}_dm`);
  if (!custom) return;
  const msg = custom.replace('{reason}', reason || 'No reason provided').replace('{user.mention}', target.toString());
  target.send(msg).catch(() => {});
}

async function sendInvokeMessage(message, command, target, reason) {
  const custom = db.get('invoke', message.guild.id, `${command}_message`);
  const text = custom
    ? custom.replace('{reason}', reason || 'No reason provided').replace('{user.mention}', target.toString())
    : null;
  if (text) return message.channel.send(text);
  return message.reply({ embeds: [success(`👍`)] });
}

// ── BAN ───────────────────────────────────────────────────────────────────────
const ban = {
  name: 'ban',
  aliases: ['b'],
  description: 'Permanently ban a member',
  usage: 'ban <member> [reason]',
  category: 'moderation',
  userPermissions: ['BanMembers'],
  botPermissions: ['BanMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    if (!HIERARCHY_SAFE(message.guild, message.member, target))
      return message.reply({ embeds: [error('You cannot ban someone above or equal to you in role hierarchy.')] });
    if (!BOT_ABOVE(message.guild, target))
      return message.reply({ embeds: [error('I cannot ban this member — they are above me in role hierarchy.')] });

    const reason = args.slice(1).join(' ') || 'No reason provided';
    await sendInvokeDM(message.guild, target.user, 'ban', reason);
    await target.ban({ reason, deleteMessageSeconds: 86400 });
    await logAction(message.guild, 'Ban', message.member, target, reason);
    sendInvokeMessage(message, 'ban', target, reason);
  },
};

// ── UNBAN ─────────────────────────────────────────────────────────────────────
const unban = {
  name: 'unban',
  aliases: [],
  description: 'Unban a user by ID',
  usage: 'unban <userID> [reason]',
  category: 'moderation',
  userPermissions: ['BanMembers'],
  botPermissions: ['BanMembers'],
  async execute(message, args) {
    const id = args[0];
    if (!id) return message.reply({ embeds: [error('Please provide a user ID.')] });
    const reason = args.slice(1).join(' ') || 'No reason provided';
    try {
      await message.guild.members.unban(id, reason);
      await logAction(message.guild, 'Unban', message.member, { user: { tag: id, id }, id }, reason);
      message.reply({ embeds: [success(`Unbanned **${id}**`)] });
    } catch {
      message.reply({ embeds: [error('Could not unban that user. Are they actually banned?')] });
    }
  },
};

// ── KICK ──────────────────────────────────────────────────────────────────────
const kick = {
  name: 'kick',
  aliases: ['k'],
  description: 'Kick a member from the server',
  usage: 'kick <member> [reason]',
  category: 'moderation',
  userPermissions: ['KickMembers'],
  botPermissions: ['KickMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    if (!HIERARCHY_SAFE(message.guild, message.member, target))
      return message.reply({ embeds: [error('You cannot kick someone above or equal to you.')] });

    const reason = args.slice(1).join(' ') || 'No reason provided';
    await sendInvokeDM(message.guild, target.user, 'kick', reason);
    await target.kick(reason);
    await logAction(message.guild, 'Kick', message.member, target, reason);
    sendInvokeMessage(message, 'kick', target, reason);
  },
};

// ── SOFTBAN ───────────────────────────────────────────────────────────────────
const softban = {
  name: 'softban',
  aliases: ['sb'],
  description: 'Ban then immediately unban (purges messages)',
  usage: 'softban <member> [reason]',
  category: 'moderation',
  userPermissions: ['BanMembers'],
  botPermissions: ['BanMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const reason = args.slice(1).join(' ') || 'No reason provided';
    await target.ban({ reason, deleteMessageSeconds: 604800 });
    await message.guild.members.unban(target.id, 'Softban');
    await logAction(message.guild, 'Softban', message.member, target, reason);
    sendInvokeMessage(message, 'softban', target, reason);
  },
};

// ── HARDBAN ───────────────────────────────────────────────────────────────────
const hardban = {
  name: 'hardban',
  aliases: ['hb'],
  description: 'Ban and purge 7 days of messages, cannot be unbanned by other mods',
  usage: 'hardban <member> [reason]',
  category: 'moderation',
  userPermissions: ['Administrator'],
  botPermissions: ['BanMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const reason = args.slice(1).join(' ') || 'No reason provided';
    const banList = db.getAll('hardbans', message.guild.id);
    banList[target.id] = { reason, mod: message.author.id, timestamp: Date.now() };
    db.setAll('hardbans', message.guild.id, banList);
    await target.ban({ reason: `[HARDBAN] ${reason}`, deleteMessageSeconds: 604800 });
    await logAction(message.guild, 'Hardban', message.member, target, reason);
    sendInvokeMessage(message, 'hardban', target, reason);
  },
};

// ── TEMPBAN ───────────────────────────────────────────────────────────────────
const tempban = {
  name: 'tempban',
  aliases: ['tb'],
  description: 'Temporarily ban a member',
  usage: 'tempban <member> <duration> [reason]',
  category: 'moderation',
  userPermissions: ['BanMembers'],
  botPermissions: ['BanMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const dur = parseDuration(args[1]);
    if (!dur) return message.reply({ embeds: [error('Invalid duration. Example: `1h`, `2d`, `1w`')] });
    const reason = args.slice(2).join(' ') || 'No reason provided';

    await target.ban({ reason });
    await logAction(message.guild, 'Temp Ban', message.member, target, reason, formatDuration(dur));

    // Schedule unban
    setTimeout(async () => {
      message.guild.members.unban(target.id, 'Tempban expired').catch(() => {});
    }, dur);

    sendInvokeMessage(message, 'tempban', target, reason);
  },
};

// ── MUTE ──────────────────────────────────────────────────────────────────────
const mute = {
  name: 'mute',
  aliases: ['m'],
  description: 'Mute a member (text)',
  usage: 'mute <member> [reason]',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  botPermissions: ['ManageRoles'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const muteRole = message.guild.roles.cache.find(r => r.name === 'Muted');
    if (!muteRole) return message.reply({ embeds: [error('Muted role not found. Run `,setupmute` first.')] });
    if (target.roles.cache.has(muteRole.id)) return message.reply({ embeds: [error('This member is already muted.')] });

    const reason = args.slice(1).join(' ') || 'No reason provided';
    await target.roles.add(muteRole, reason);
    await logAction(message.guild, 'Mute', message.member, target, reason);
    sendInvokeMessage(message, 'mute', target, reason);
  },
};

// ── UNMUTE ────────────────────────────────────────────────────────────────────
const unmute = {
  name: 'unmute',
  aliases: ['um'],
  description: 'Unmute a member',
  usage: 'unmute <member> [reason]',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  botPermissions: ['ManageRoles'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const muteRole = message.guild.roles.cache.find(r => r.name === 'Muted');
    if (!muteRole || !target.roles.cache.has(muteRole.id))
      return message.reply({ embeds: [error('This member is not muted.')] });
    const reason = args.slice(1).join(' ') || 'No reason provided';
    await target.roles.remove(muteRole, reason);
    await logAction(message.guild, 'Unmute', message.member, target, reason);
    message.reply({ embeds: [success(`Unmuted **${target.user.tag}**`)] });
  },
};

// ── TIMEOUT ───────────────────────────────────────────────────────────────────
const timeout = {
  name: 'timeout',
  aliases: ['to'],
  description: 'Timeout a member for a duration',
  usage: 'timeout <member> <duration> [reason]',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  botPermissions: ['ModerateMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const dur = parseDuration(args[1]);
    if (!dur) return message.reply({ embeds: [error('Invalid duration. Example: `1h`, `2d`')] });
    if (dur > 2419200000) return message.reply({ embeds: [error('Timeout cannot exceed 28 days.')] });
    const reason = args.slice(2).join(' ') || 'No reason provided';
    await target.timeout(dur, reason);
    await logAction(message.guild, 'Timeout', message.member, target, reason, formatDuration(dur));
    sendInvokeMessage(message, 'timeout', target, reason);
  },
};

// ── UNTIMEOUT ─────────────────────────────────────────────────────────────────
const untimeout = {
  name: 'untimeout',
  aliases: ['uto'],
  description: 'Remove a timeout from a member',
  usage: 'untimeout <member>',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  botPermissions: ['ModerateMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    await target.timeout(null);
    message.reply({ embeds: [success(`Removed timeout from **${target.user.tag}**`)] });
  },
};

// ── WARN ──────────────────────────────────────────────────────────────────────
const warn = {
  name: 'warn',
  aliases: ['w'],
  description: 'Warn a member',
  usage: 'warn <member> [reason]',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const reason = args.slice(1).join(' ') || 'No reason provided';

    const warns = db.getAll('warnings', message.guild.id);
    if (!warns[target.id]) warns[target.id] = [];
    warns[target.id].push({ reason, mod: message.author.id, timestamp: Date.now() });
    db.setAll('warnings', message.guild.id, warns);

    await sendInvokeDM(message.guild, target.user, 'warn', reason);
    await logAction(message.guild, `Warn (#${warns[target.id].length})`, message.member, target, reason);
    sendInvokeMessage(message, 'warn', target, reason);
  },
};

// ── WARNINGS ──────────────────────────────────────────────────────────────────
const warnings = {
  name: 'warnings',
  aliases: ['warns'],
  description: 'View warnings for a member',
  usage: 'warnings <member>',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });

    const warns = db.getAll('warnings', message.guild.id)[target.id] || [];
    if (!warns.length) return message.reply({ embeds: [success(`**${target.user.tag}** has no warnings.`)] });

    const e = embed('warning')
      .setTitle(`⚠️ Warnings for ${target.user.tag}`)
      .setDescription(warns.map((w, i) => `**${i + 1}.** ${w.reason} — <@${w.mod}> <t:${Math.floor(w.timestamp / 1000)}:R>`).join('\n'));
    message.reply({ embeds: [e] });
  },
};

// ── CLEARWARNINGS ─────────────────────────────────────────────────────────────
const clearwarnings = {
  name: 'clearwarnings',
  aliases: ['clearwarns', 'delwarns'],
  description: 'Clear all warnings for a member',
  usage: 'clearwarnings <member>',
  category: 'moderation',
  userPermissions: ['Administrator'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const warns = db.getAll('warnings', message.guild.id);
    delete warns[target.id];
    db.setAll('warnings', message.guild.id, warns);
    message.reply({ embeds: [success(`Cleared all warnings for **${target.user.tag}**`)] });
  },
};

// ── JAIL ──────────────────────────────────────────────────────────────────────
const jail = {
  name: 'jail',
  aliases: ['j'],
  description: 'Restrict a member to the #jail channel',
  usage: 'jail <member> [reason]',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  botPermissions: ['ManageRoles'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const jailedRole = message.guild.roles.cache.find(r => r.name === 'jailed');
    if (!jailedRole) return message.reply({ embeds: [error('jailed role not found. Run `,setup` first.')] });

    const reason = args.slice(1).join(' ') || 'No reason provided';
    // Save previous roles
    const prevRoles = target.roles.cache.filter(r => r.id !== message.guild.roles.everyone.id && r.id !== jailedRole.id).map(r => r.id);
    db.set('jaildata', message.guild.id, target.id, prevRoles);
    await target.roles.set([jailedRole], reason);

    const jailChannel = message.guild.channels.cache.find(c => c.name === 'jail');
    if (jailChannel) jailChannel.send(`${target} you have been jailed. Reason: **${reason}**`).catch(() => {});

    await sendInvokeDM(message.guild, target.user, 'jail', reason);
    await logAction(message.guild, 'Jail', message.member, target, reason);
    sendInvokeMessage(message, 'jail', target, reason);
  },
};

// ── UNJAIL ────────────────────────────────────────────────────────────────────
const unjail = {
  name: 'unjail',
  aliases: ['uj'],
  description: 'Release a member from jail',
  usage: 'unjail <member> [reason]',
  category: 'moderation',
  userPermissions: ['ModerateMembers'],
  botPermissions: ['ManageRoles'],
  async execute(message, args) {
    const target = await getTarget(message, args);
    if (!target) return message.reply({ embeds: [error('Please mention a valid member.')] });
    const jailedRole = message.guild.roles.cache.find(r => r.name === 'jailed');
    if (!jailedRole || !target.roles.cache.has(jailedRole.id))
      return message.reply({ embeds: [error('This member is not jailed.')] });

    const prevRoles = db.get('jaildata', message.guild.id, target.id) || [];
    const rolesToRestore = prevRoles.filter(id => message.guild.roles.cache.has(id));
    await target.roles.set(rolesToRestore.length ? rolesToRestore : []);
    db.delete('jaildata', message.guild.id, target.id);

    const reason = args.slice(1).join(' ') || 'No reason provided';
    await logAction(message.guild, 'Unjail', message.member, target, reason);
    message.reply({ embeds: [success(`Released **${target.user.tag}** from jail.`)] });
  },
};

// ── PURGE ─────────────────────────────────────────────────────────────────────
const purge = {
  name: 'purge',
  aliases: ['clear', 'prune'],
  description: 'Bulk delete messages',
  usage: 'purge <amount> [member]',
  category: 'moderation',
  userPermissions: ['ManageMessages'],
  botPermissions: ['ManageMessages'],
  async execute(message, args) {
    const amount = parseInt(args[0]);
    if (isNaN(amount) || amount < 1 || amount > 100)
      return message.reply({ embeds: [error('Please provide a number between 1 and 100.')] });

    let messages = await message.channel.messages.fetch({ limit: amount + 1 });

    if (args[1]) {
      const target = await getTarget(message, args.slice(1));
      if (target) messages = messages.filter(m => m.author.id === target.id);
    }

    const deleted = await message.channel.bulkDelete(messages, true);
    const reply = await message.channel.send({ embeds: [success(`Deleted **${deleted.size}** messages.`)] });
    setTimeout(() => reply.delete().catch(() => {}), 4000);
  },
};

// ── INVOKE ────────────────────────────────────────────────────────────────────
const invoke = {
  name: 'invoke',
  aliases: [],
  description: 'Customize moderation command responses',
  usage: 'invoke <command> <message|dm> <text>',
  category: 'moderation',
  userPermissions: ['Administrator'],
  async execute(message, args) {
    const cmd  = args[0]?.toLowerCase();
    const type = args[1]?.toLowerCase();
    const text = args.slice(2).join(' ');

    const valid = ['ban', 'kick', 'mute', 'jail', 'warn', 'tempban', 'softban', 'hardban', 'timeout'];
    if (!valid.includes(cmd)) return message.reply({ embeds: [error(`Valid commands: ${valid.join(', ')}`)] });
    if (!['message', 'dm'].includes(type)) return message.reply({ embeds: [error('Type must be `message` or `dm`')] });
    if (!text) return message.reply({ embeds: [error('Please provide the message text.')] });

    db.set('invoke', message.guild.id, `${cmd}_${type}`, text);
    message.reply({ embeds: [success(`Invoke **${type}** for \`${cmd}\` set to:\n${text}`)] });
  },
};

module.exports = { ban, unban, kick, softban, hardban, tempban, mute, unmute, timeout, untimeout, warn, warnings, clearwarnings, jail, unjail, purge, invoke };
