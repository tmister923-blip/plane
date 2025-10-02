const { Client, GatewayIntentBits, Collection } = require('discord.js');
const express = require('express');
const GameManager = require('./src/GameManager');
const { registerCommands } = require('./src/commands/commandHandler');

// Create Express app for Render.com health check
const app = express();
const PORT = process.env.PORT || 1000;

app.get('/', (req, res) => {
  res.json({ status: 'Bot is running!', timestamp: new Date().toISOString() });
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', uptime: process.uptime() });
});

// Start Express server
app.listen(PORT, () => {
  console.log(`🌐 Server running on port ${PORT}`);
});

// Create Discord bot
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// Initialize game manager
const gameManager = new GameManager();

client.once('ready', async () => {
  console.log(`🚁 ${client.user.tag} is online and ready to crash!`);
  console.log(`📡 Bot is running on ${client.guilds.cache.size} servers`);
  
  // Register slash commands
  await registerCommands(client);
});

client.on('interactionCreate', async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleSlashCommand(interaction);
    } else if (interaction.isButton()) {
      await handleButtonInteraction(interaction);
    }
  } catch (error) {
    console.error('❌ Error handling interaction:', error);
    
    const errorMessage = 'An error occurred while processing your request. Please try again.';
    
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: errorMessage, ephemeral: true });
    } else {
      await interaction.reply({ content: errorMessage, ephemeral: true });
    }
  }
});

async function handleSlashCommand(interaction) {
  const { commandName } = interaction;
  
  switch (commandName) {
    case 'crash':
      await gameManager.handleCrashCommand(interaction);
      break;
    case 'balance':
      await gameManager.handleBalanceCommand(interaction);
      break;
    case 'stats':
      await gameManager.handleStatsCommand(interaction);
      break;
    default:
      await interaction.reply({ content: 'Unknown command!', ephemeral: true });
  }
}

async function handleButtonInteraction(interaction) {
  const [action, userId, gameId] = interaction.customId.split('_');
  
  if (action === 'cashout') {
    await gameManager.handleCashOut(interaction, userId, gameId);
  }
}

// Error handling
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

// Login to Discord
const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('❌ DISCORD_TOKEN environment variable is required!');
  process.exit(1);
}

client.login(token);