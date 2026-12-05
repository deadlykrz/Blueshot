const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');
const archiver = require('archiver');
const fs = require('fs');
const path = require('path');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('backup')
        .setDescription('Create a full source code backup (Owner Only)'),

    async execute(interaction) {
        // Owner Check
        if (interaction.user.id !== process.env.OWNER_ID) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **This command is restricted to the bot owner.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const loading = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`<a:cyanbadge:1562333938507186237> **Initializing secure backup sequence...**`)
        );
        
        await interaction.reply({ components: [loading], flags: MessageFlags.IsComponentsV2 });

        try {
            const backupFile = await createBackup();
            
            // Try to DM the owner
            try {
                const dmMsg = await interaction.user.send({
                    content: `📦 **The Blueshot Source Backup**\n-# Generated on <t:${Math.floor(Date.now() / 1000)}:F>`,
                    files: [backupFile]
                });

                // Auto-delete DM after 10 minutes for security
                setTimeout(() => dmMsg.delete().catch(() => {}), 600000);
            } catch (e) {
                // If DMs are closed, send in channel (risky but requested)
                const warning = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`⚠️ **DMs are closed. Uploading backup here (This message will self-destruct).**`));
                await interaction.editReply({ components: [warning] });
                
                const channelMsg = await interaction.followUp({
                    files: [backupFile],
                    flags: MessageFlags.Ephemeral // Still try to keep it hidden if possible
                });
                setTimeout(() => channelMsg.delete().catch(() => {}), 60000);
            }

            if (fs.existsSync(backupFile)) fs.unlinkSync(backupFile);

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Source code backup completed and delivered.**`)
            );
            return interaction.editReply({ components: [success] });

        } catch (error) {
            console.error(error);
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Backup failed:** \`${error.message}\``)
            );
            return interaction.editReply({ components: [err] });
        }
    }
};

async function createBackup() {
    const rootDir = process.cwd();
    const backupPath = path.join(rootDir, `blueshot_backup_${Date.now()}.zip`);

    const output = fs.createWriteStream(backupPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    return new Promise((resolve, reject) => {
        output.on('close', () => resolve(backupPath));
        archive.on('error', (err) => reject(err));

        archive.pipe(output);

        // Include essential files and directories
        const includeDirs = ['commands', 'events', 'utils', 'loaders', 'custom'];
        includeDirs.forEach(dir => {
            if (fs.existsSync(path.join(rootDir, dir))) {
                archive.directory(path.join(rootDir, dir), dir);
            }
        });

        const includeFiles = ['index.js', 'package.json', '.env', 'deploy-commands.js'];
        includeFiles.forEach(file => {
            if (fs.existsSync(path.join(rootDir, file))) {
                archive.file(path.join(rootDir, file), { name: file });
            }
        });

        archive.finalize();
    });
}
