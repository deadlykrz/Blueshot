const {
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');

const OWNER_ID = '1437049201476243506';
const EMOJI_RE = /<(?<animated>a?):(?<name>[A-Za-z0-9_]{2,32}):(?<id>\d{17,20})>/g;

function collectStrings(value, output = []) {
  if (typeof value === 'string') output.push(value);
  else if (Array.isArray(value)) value.forEach(item => collectStrings(item, output));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => collectStrings(item, output));
  return output;
}

function extractEmojis(message) {
  const strings = [message.content || ''];
  for (const embed of message.embeds || []) strings.push(...collectStrings(embed.toJSON()));
  for (const component of message.components || []) strings.push(...collectStrings(component.toJSON ? component.toJSON() : component));
  const found = new Map();
  for (const text of strings) {
    EMOJI_RE.lastIndex = 0;
    let match;
    while ((match = EMOJI_RE.exec(text)) !== null) {
      const { id, name, animated } = match.groups;
      if (!found.has(id)) found.set(id, {
        id, name, animated: Boolean(animated),
        url: `https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}?size=4096&quality=lossless`,
      });
    }
  }
  return [...found.values()];
}

function container(title, body) {
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(title))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(body));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('devsteal')
    .setDescription('Copy custom emojis from a message into this server (owner only).')
    .addStringOption(option => option
      .setName('message_link')
      .setDescription('Link to the message containing the emojis')
      .setRequired(true)),

  async execute(interaction) {
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({ content: 'This command is restricted to the bot owner.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.guild) {
      return interaction.reply({ content: 'This command can only be used in a server.', flags: MessageFlags.Ephemeral });
    }
    if (!interaction.guild.members.me?.permissions.has(PermissionFlagsBits.ManageGuildExpressions)) {
      return interaction.reply({ content: 'I need the **Manage Expressions** permission in this server.', flags: MessageFlags.Ephemeral });
    }

    const link = interaction.options.getString('message_link', true).trim();
    const match = link.match(/discord(?:app)?\.com\/channels\/(\d{17,20})\/(\d{17,20})\/(\d{17,20})/i);
    if (!match) {
      return interaction.reply({ content: 'Provide a valid Discord message link.', flags: MessageFlags.Ephemeral });
    }
    const [, guildId, channelId, messageId] = match;
    if (guildId !== interaction.guildId) {
      return interaction.reply({ content: 'The message link must point to a message in this server.', flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || !channel.messages) {
      return interaction.editReply({ components: [container('## DEVSTEAL FAILED', 'I cannot access that text channel.')] , flags: MessageFlags.IsComponentsV2 });
    }
    const source = await channel.messages.fetch(messageId).catch(() => null);
    if (!source) {
      return interaction.editReply({ components: [container('## DEVSTEAL FAILED', 'I could not fetch that message. Check the link and my channel permissions.')], flags: MessageFlags.IsComponentsV2 });
    }

    const emojis = extractEmojis(source);
    if (!emojis.length) {
      return interaction.editReply({ components: [container('## DEVSTEAL', 'No custom Discord emojis were found in the message content, embeds, or components.')], flags: MessageFlags.IsComponentsV2 });
    }

    const created = [];
    const skipped = [];
    for (const emoji of emojis) {
      if (interaction.guild.emojis.cache.some(existing => existing.name === emoji.name)) {
        skipped.push(`${emoji.name} — name already exists`);
        continue;
      }
      try {
        const uploaded = await interaction.guild.emojis.create({
          attachment: emoji.url,
          name: emoji.name,
          reason: `/devsteal requested by ${interaction.user.tag} (${interaction.user.id})`,
        });
        created.push(uploaded);
      } catch (error) {
        skipped.push(`${emoji.name} — ${error?.message || 'Discord rejected the upload'}`);
      }
    }

    const addedText = created.length ? created.map(e => `• ${e} **${e.name}**`).join('\n') : 'None';
    const skippedText = skipped.length ? skipped.slice(0, 15).map(s => `• ${s}`).join('\n') : 'None';
    const extra = skipped.length > 15 ? `\n…and ${skipped.length - 15} more.` : '';
    const body = `**Found:** ${emojis.length}\n**Added:** ${created.length}\n**Skipped/failed:** ${skipped.length}\n\n**Added emojis**\n${addedText}\n\n**Skipped / failed**\n${skippedText}${extra}`;
    return interaction.editReply({ components: [container('## THE BLUESHOT — DEVSTEAL', body)], flags: MessageFlags.IsComponentsV2 });
  },
};
