const { embed } = require('../../utils/embed');
const db = require('../../database/db');

module.exports = {
  name: 'help',
  aliases: ['h', 'commands'],
  description: 'List all commands or get info on a specific one',
  usage: 'help [command]',
  category: 'utility',

  async execute(message, args, client) {
    const prefix = db.getPrefix(message.guild.id);

    if (args[0]) {
      const name = args[0].toLowerCase();
      const cmd  = client.commands.get(name) || client.commands.get(client.aliases.get(name));
      if (!cmd) return message.reply({ embeds: [embed('error').setDescription(`❌ No command named \`${name}\` found.`)] });

      const e = embed('primary')
        .setTitle(`📋 ${cmd.name}`)
        .addFields(
          { name: 'Description', value: cmd.description || 'No description', inline: false },
          { name: 'Usage',       value: `\`${prefix}${cmd.usage || cmd.name}\``, inline: true },
          { name: 'Category',    value: cmd.category || 'misc', inline: true },
        );
      if (cmd.aliases?.length) e.addFields({ name: 'Aliases', value: cmd.aliases.map(a => `\`${a}\``).join(', '), inline: true });
      if (cmd.cooldown)        e.addFields({ name: 'Cooldown', value: `${cmd.cooldown}s`, inline: true });
      return message.reply({ embeds: [e] });
    }

    // Group by category
    const categories = {};
    for (const [, cmd] of client.commands) {
      const cat = cmd.category || 'misc';
      if (!categories[cat]) categories[cat] = [];
      categories[cat].push(cmd.name);
    }

    const ICONS = {
      moderation: '🔨', config: '⚙️', security: '🛡️', music: '🎵',
      giveaway: '🎉', roles: '🎭', utility: '🔧', misc: '💫',
    };

    const e = embed('primary')
      .setTitle('📖 Command List')
      .setDescription(`Prefix: \`${prefix}\` • Use \`${prefix}help <command>\` for details`)
      .setFooter({ text: `${client.commands.size} commands total` });

    for (const [cat, cmds] of Object.entries(categories).sort()) {
      e.addFields({
        name: `${ICONS[cat] || '📌'} ${cat.charAt(0).toUpperCase() + cat.slice(1)}`,
        value: cmds.map(c => `\`${c}\``).join(' '),
      });
    }

    message.reply({ embeds: [e] });
  },
};
