# Premium Discord Bot

A premium multipurpose Discord bot with moderation, security, server config, music, giveaways, and integrations.

## Setup

1. Create a `.env` file with your `DISCORD_TOKEN`
2. Run `npm install`
3. Run `npm start`

## Commands

Default prefix is `,` — change with `,prefix set <symbol>`

### Phase 1 (live)
- `,setup` — creates jail channel, jail-log, jailed role
- `,setupmute` — creates Muted, Image Muted, Reaction Muted roles
- `,prefix set <symbol>` — change server prefix
- `,help [command]` — list all commands

### Moderation
`ban` `unban` `kick` `softban` `hardban` `tempban` `mute` `unmute` `timeout` `untimeout` `warn` `warnings` `clearwarnings` `jail` `unjail` `purge` `invoke`

## Deployment

Deployed via Railway — push to `main` branch triggers auto-deploy.
