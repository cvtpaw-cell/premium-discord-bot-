const { PermissionFlagsBits, ChannelType } = require('discord.js');
const { embed } = require('../../utils/embed');

module.exports = {
  name: 'setupmute',
  aliases: ['mutesetup'],
  description: 'Creates Muted, Image Muted, and Reaction Muted roles',
  usage: 'setupmute',
  category: 'config',
  userPermissions: ['Administrator'],
  botPermissions: ['ManageChannels', 'ManageRoles'],

  async execute(message) {
    const { guild } = message;
    const statusMsg = await message.reply({ embeds: [embed('info').setDescription('⚙️ Creating mute roles...')] });

    const roles = [
      { name: 'Muted',          deny: { SendMessages: false, AddReactions: false } },
      { name: 'Image Muted',    deny: { AttachFiles: false, EmbedLinks: false } },
      { name: 'Reaction Muted', deny: { AddReactions: false } },
    ];

    const results = [];
    for (const roleDef of roles) {
      let role = guild.roles.cache.find(r => r.name === roleDef.name);
      if (!role) {
        role = await guild.roles.create({ name: roleDef.name, color: 0x99AAB5, reason: 'Mute setup' });
        results.push(`✅ Created **${roleDef.name}** role`);
      } else {
        results.push(`⏭️ **${roleDef.name}** already exists`);
      }

      // Apply to all text channels
      for (const [, channel] of guild.channels.cache) {
        if (channel.type === ChannelType.GuildCategory) continue;
        try {
          const overrides = {};
          if (roleDef.name === 'Muted')          overrides.SendMessages = false;
          if (roleDef.name === 'Image Muted')    { overrides.AttachFiles = false; overrides.EmbedLinks = false; }
          if (roleDef.name === 'Reaction Muted') overrides.AddReactions = false;
          await channel.permissionOverwrites.edit(role, overrides);
        } catch {}
      }
    }

    await statusMsg.edit({
      embeds: [
        embed('success')
          .setTitle('✅ Mute roles created')
          .setDescription(results.join('\n')),
      ],
    });
  },
};
