const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("playliked")
        .setDescription("Instantly queue and play all your liked songs"),

    async execute(interaction) {
        const likedSongs = interaction.client.db.get('liked_songs', interaction.user.id, []);
        
        if (!likedSongs.length) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **You haven't liked any songs yet.**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        const { channel } = interaction.member.voice;
        if (!channel) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **You need to be in a voice channel first.**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        if (!interaction.guild.members.me.permissionsIn(channel).has([PermissionFlagsBits.Connect, PermissionFlagsBits.Speak])) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **I don't have permissions to join or speak in your channel.**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        await interaction.deferReply();

        let player = interaction.client.poru.players.get(interaction.guild.id);
        if (!player) {
            let preferredNode = interaction.client.db.get('global', 'preferredNode', null);
            
            if (preferredNode) {
                const targetNode = interaction.client.poru.nodes.get(preferredNode);
                if (!targetNode || !targetNode.isConnected) {
                    preferredNode = null;
                }
            }

            const connectionOptions = {
                guildId: interaction.guild.id,
                voiceChannel: channel.id,
                textChannel: interaction.channel.id,
                deaf: true,
            };
            if (preferredNode) connectionOptions.nodeName = preferredNode;

            player = await interaction.client.poru.createConnection(connectionOptions);
        } else if (player.voiceChannel !== channel.id) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **I'm already playing music in another voice channel.**`)
            );
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        let queued = 0;
        
        // Deep copy the tracks and assign the requester
        for (const savedTrack of likedSongs) {
            const trackCopy = JSON.parse(JSON.stringify(savedTrack));
            trackCopy.info.requester = interaction.user;
            player.queue.add(trackCopy);
            queued++;
        }

        if (!player.isPlaying && !player.isPaused) await player.play();

        const success = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Successfully added ${queued} liked songs to the queue!**`)
        );
        return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    }
};
