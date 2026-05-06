const db = require('../database/db');

module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    if (message.author.bot || !message.guild) return;

    const prefix = db.getPrefix(message.guild.id);
    if (!message.content.startsWith(prefix)) return;

    const args    = message.content.slice(prefix.length).trim().split(/ +/);
    const cmdName = args.shift().toLowerCase();

    // Resolve aliases
    const resolvedName = client.aliases.get(cmdName) || cmdName;
    const command       = client.commands.get(resolvedName);
    if (!command) return;

    // Cooldown check
    if (!client.cooldowns.has(command.name)) {
      client.cooldowns.set(command.name, new Map());
    }
    const now        = Date.now();
    const timestamps = client.cooldowns.get(command.name);
    const cooldown   = (command.cooldown || 3) * 1000;
    if (timestamps.has(message.author.id)) {
      const expiry = timestamps.get(message.author.id) + cooldown;
      if (now < expiry) {
        const left = ((expiry - now) / 1000).toFixed(1);
        return message.reply({ content: `⏳ Please wait **${left}s** before using \`${command.name}\` again.`, allowedMentions: { repliedUser: false } });
      }
    }
    timestamps.set(message.author.id, now);
    setTimeout(() => timestamps.delete(message.author.id), cooldown);

    // Permission check
    if (command.userPermissions) {
      const missing = command.userPermissions.filter(p => !message.member.permissions.has(p));
      if (missing.length) {
        return message.reply({ content: `🔒 You need the **${missing.join(', ')}** permission(s) to use this command.`, allowedMentions: { repliedUser: false } });
      }
    }
    if (command.botPermissions) {
      const missing = command.botPermissions.filter(p => !message.guild.members.me.permissions.has(p));
      if (missing.length) {
        return message.reply({ content: `🔒 I need the **${missing.join(', ')}** permission(s) to run this command.`, allowedMentions: { repliedUser: false } });
      }
    }

    // Execute
    try {
      await command.execute(message, args, client);
    } catch (err) {
      console.error(`[Command Error] ${command.name}:`, err);
      message.reply({ content: '❌ Something went wrong running that command.', allowedMentions: { repliedUser: false } }).catch(() => {});
    }
  },
};
