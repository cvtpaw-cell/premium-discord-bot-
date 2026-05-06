const { PermissionFlagsBits } = require('discord.js');

const HIERARCHY_SAFE = (guild, member, target) => {
  if (!target) return true;
  if (target.id === guild.ownerId) return false;
  if (member.id === guild.ownerId) return true;
  return member.roles.highest.comparePositionTo(target.roles.highest) > 0;
};

const BOT_ABOVE = (guild, target) => {
  if (!target) return true;
  return guild.members.me.roles.highest.comparePositionTo(target.roles.highest) > 0;
};

const isMod = (member) =>
  member.permissions.has(PermissionFlagsBits.ModerateMembers) ||
  member.permissions.has(PermissionFlagsBits.BanMembers) ||
  member.permissions.has(PermissionFlagsBits.KickMembers) ||
  member.permissions.has(PermissionFlagsBits.Administrator);

const isAdmin = (member) =>
  member.permissions.has(PermissionFlagsBits.Administrator) ||
  member.id === member.guild.ownerId;

module.exports = { HIERARCHY_SAFE, BOT_ABOVE, isMod, isAdmin };
