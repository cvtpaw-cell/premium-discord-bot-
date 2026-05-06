const db = require('../../database/db');
const { success, error } = require('../../utils/embed');

module.exports = {
  name: 'prefix',
  aliases: [],
  description: 'View or change the server prefix',
  usage: 'prefix [set <symbol>]',
  category: 'config',
  userPermissions: ['ManageGuild'],

  async execute(message, args) {
    const current = db.getPrefix(message.guild.id);

    if (!args[0]) {
      return message.reply({ embeds: [success(`Current prefix: \`${current}\`\nChange it with \`prefix set <symbol>\``)] });
    }

    if (args[0].toLowerCase() === 'set') {
      const newPrefix = args[1];
      if (!newPrefix) return message.reply({ embeds: [error('Please provide a prefix. Example: `prefix set !`')] });
      if (newPrefix.length > 5) return message.reply({ embeds: [error('Prefix must be 5 characters or fewer.')] });

      db.setPrefix(message.guild.id, newPrefix);
      return message.reply({ embeds: [success(`Prefix updated to \`${newPrefix}\``)] });
    }
  },
};
