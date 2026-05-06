const { PermissionFlagsBits, ChannelType } = require('discord.js');
const { success, error, embed } = require('../../utils/embed');

module.exports = {
  name: 'setup',
  aliases: [],
  description: 'Creates the moderation infrastructure (jail channel, jail-log, jailed role)',
  usage: 'setup',
  category: 'config',
  userPermissions: ['Administrator'],
  botPermissions: ['ManageChannels', 'ManageRoles'],

  async execute(message) {
    const { guild } = message;
    const me = guild.members.me;

    const statusMsg = await message.reply({ embeds: [embed('info').setDescription('⚙️ Setting up moderation infrastructure...')] });

    const results = [];

    // ── Jailed role ──────────────────────────────────────────────
    let jailedRole = guild.roles.cache.find(r => r.name === 'jailed');
    if (!jailedRole) {
      jailedRole = await guild.roles.create({ name: 'jailed', color: 0x99AAB5, reason: 'Bot setup' });
      results.push('✅ Created **jailed** role');
    } else {
      results.push('⏭️ **jailed** role already exists');
    }

    // ── Apply jailed deny perms to all channels ──────────────────
    let channelsUpdated = 0;
    for (const [, channel] of guild.channels.cache) {
      if (channel.type === ChannelType.GuildCategory) continue;
      try {
        await channel.permissionOverwrites.edit(jailedRole, {
          ViewChannel: false,
          SendMessages: false,
          ReadMessageHistory: false,
        });
        channelsUpdated++;
      } catch {}
    }
    results.push(`✅ Applied **jailed** deny perms to ${channelsUpdated} channels`);

    // ── Jail channel ─────────────────────────────────────────────
    let jailChannel = guild.channels.cache.find(c => c.name === 'jail');
    if (!jailChannel) {
      jailChannel = await guild.channels.create({
        name: 'jail',
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
          { id: jailedRole, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] },
          { id: me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
        ],
        reason: 'Bot setup',
      });
      results.push('✅ Created **#jail** channel');
    } else {
      results.push('⏭️ **#jail** channel already exists');
    }

    // ── Jail-log channel ─────────────────────────────────────────
    let jailLogChannel = guild.channels.cache.find(c => c.name === 'jail-log');
    if (!jailLogChannel) {
      jailLogChannel = await guild.channels.create({
        name: 'jail-log',
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
          { id: me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
        ],
        reason: 'Bot setup',
      });
      results.push('✅ Created **#jail-log** channel');
    } else {
      results.push('⏭️ **#jail-log** channel already exists');
    }

    await statusMsg.edit({
      embeds: [
        embed('success')
          .setTitle('✅ Setup complete')
          .setDescription(results.join('\n'))
          .setFooter({ text: 'Run ,setupmute to create mute roles' }),
      ],
    });
  },
};
