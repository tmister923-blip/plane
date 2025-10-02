const { SlashCommandBuilder, REST, Routes } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('crash')
    .setDescription('Join the crash game with a bet')
    .addIntegerOption(option =>
      option.setName('bet')
        .setDescription('Amount to bet (minimum 10)')
        .setRequired(true)
        .setMinValue(10)
        .setMaxValue(10000)
    ),
  
  new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Check your current balance'),
    
  new SlashCommandBuilder()
    .setName('stats')
    .setDescription('View your crash game statistics')
];

async function registerCommands(client) {
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  
  try {
    console.log('🔄 Started refreshing application (/) commands.');

    // Register commands globally
    await rest.put(
      Routes.applicationCommands(client.user.id),
      { body: commands.map(command => command.toJSON()) },
    );

    console.log('✅ Successfully reloaded application (/) commands.');
  } catch (error) {
    console.error('❌ Error registering commands:', error);
  }
}

module.exports = { registerCommands };