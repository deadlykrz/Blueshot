const {
    ContainerBuilder,
    TextDisplayBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    RoleSelectMenuBuilder,
    UserSelectMenuBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');

/**
 * 🎨 Blueshot | Premium Role Intelligence UI (v2.0)
 * Redesigned for maximum aesthetic appeal and intuitive UX.
 */

function buildRoleMainMenu() {
    const section = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <a:A_cyanthunder:1562333997995003954> Role Management Console`),
            new TextDisplayBuilder().setContent(
                `Welcome to the **Role Intelligence Hub**. From here, you can manage your server's hierarchy with surgical precision.\n\n` +
                `### ⚡ Quick Actions\n` +
                `• **Add Roles:** Grant authority to specific sectors or individuals.\n` +
                `• **Remove Roles:** Revoke permissions from unauthorized members.\n\n` +
                `-# Select an operation below to proceed with the deployment.`
            )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL('https://cdn.discordapp.com/emojis/1562333997995003954.gif?size=1024&quality=lossless'));

    return new ContainerBuilder()
        .addSectionComponents(section)
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('role_menu_add')
                    .setLabel('Assign Roles')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('role_menu_remove')
                    .setLabel('Revoke Roles')
                    .setStyle(ButtonStyle.Danger)
            )
        );
}

function buildRoleTypeSelection(action) {
    const isAdd = action === 'add';
    const title = isAdd ? 'Assign Roles' : 'Revoke Roles';
    const colorEmoji = isAdd ? '🔵' : '🔴';

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## ${colorEmoji} Target Selection | ${title}`),
            new TextDisplayBuilder().setContent(`Identify the members you wish to include in this operation. You can target the entire server, specific demographics, or individual users.`)
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(`role_select_type_${action}`)
                    .setPlaceholder('Choose Target Group...')
                    .addOptions(
                        { label: 'Global (All Members)', value: 'all', description: `Target every member in the server`, emoji: '🌍' },
                        { label: 'Humans (Verified Users)', value: 'humans', description: `Target real members only (excludes bots)`, emoji: '👤' },
                        { label: 'Synthetic (Bot Accounts)', value: 'bots', description: `Target automated bot accounts only`, emoji: '🤖' },
                        { label: 'Individual (Specific Member)', value: 'user', description: `Target a single member by name or ID`, emoji: '🎯' }
                    )
            )
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('role_home')
                    .setLabel('Back to Console')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('⬅️')
            )
        );
}

function buildRolePicker(action, type, targetUserId = null) {
    const isAdd = action === 'add';
    const customId = targetUserId ? `role_pick_role_${action}_${type}_${targetUserId}` : `role_pick_role_${action}_${type}`;

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 🏷️ Role Selection | ${action.charAt(0).toUpperCase() + action.slice(1)}ing`),
            new TextDisplayBuilder().setContent(`Please select the role you wish to ${action} for the **${type.toUpperCase()}** target group.`)
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new RoleSelectMenuBuilder()
                    .setCustomId(customId)
                    .setPlaceholder('Select the target role...')
            )
        );
}

function buildUserPicker(action) {
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 🎯 Target Search | Individual`),
            new TextDisplayBuilder().setContent(`Search the server index and select the member you wish to manage.`)
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new UserSelectMenuBuilder()
                    .setCustomId(`role_pick_user_${action}`)
                    .setPlaceholder('Search for a member...')
            )
        );
}

function buildRoleConfirmation(action, type, roleId, targetUserId = null) {
    const isAdd = action === 'add';
    const targetDisplay = targetUserId ? `<@${targetUserId}>` : `**${type.toUpperCase()}**`;

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 🛡️ Operation Confirmation`),
            new TextDisplayBuilder().setContent(
                `### <a:doty:1562333961135325288> Final Review\n` +
                `> **Action:** ${isAdd ? 'Assigning' : 'Revoking'}\n` +
                `> **Target:** ${targetDisplay}\n` +
                `> **Role:** <@&${roleId}>\n\n` +
                `**Warning:** Large-scale role modifications may take a few moments to propagate through the server. Proceed with caution.`
            )
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`role_confirm_${action}_${type}_${roleId}${targetUserId ? `_${targetUserId}` : ''}`)
                    .setLabel('Execute Operation')
                    .setStyle(isAdd ? ButtonStyle.Primary : ButtonStyle.Danger)
                    .setEmoji('⚔️'),
                new ButtonBuilder()
                    .setCustomId('role_home')
                    .setLabel('Abort')
                    .setStyle(ButtonStyle.Secondary)
            )
        );
}

module.exports = {
    buildRoleMainMenu,
    buildRoleTypeSelection,
    buildRolePicker,
    buildUserPicker,
    buildRoleConfirmation
};
