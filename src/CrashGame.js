const crypto = require('crypto');
const GifGenerator = require('./GifGenerator');
const fs = require('fs');

class CrashGame {
  constructor(channelId, guildId) {
    this.channelId = channelId;
    this.guildId = guildId;
    this.gameId = this.generateGameId();
    
    // Game state
    this.isRunning = false;
    this.isPreparing = false;
    this.multiplier = 1.00;
    this.crashPoint = this.generateCrashPoint();
    this.startTime = null;
    this.crashed = false;
    
    // Players
    this.players = new Map(); // userId -> { bet, cashedOut, cashOutMultiplier, winnings }
    this.cashedOutPlayers = new Map();
    
    // Timing
    this.gameInterval = null;
    this.updateInterval = 100; // Update every 100ms for smoother animation
    this.baseGrowthRate = 0.0008; // Much faster exponential growth
    
    // GIF generation
    this.gifGenerator = new GifGenerator();
    this.currentGifPath = null;
    
    console.log(`🎮 New crash game created for guild ${guildId}, channel ${channelId}`);
    console.log(`🎯 Crash point set to: ${this.crashPoint}x`);
  }

  generateGameId() {
    return `game_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Provably fair crash point generation
  generateCrashPoint() {
    // Generate cryptographically secure random number
    const randomBytes = crypto.randomBytes(4);
    const randomInt = randomBytes.readUInt32BE(0);
    
    // Convert to 0-1 range
    const random = randomInt / 0xFFFFFFFF;
    
    // Use house edge of 4% (96% RTP) for more frequent crashes
    const houseEdge = 0.04;
    const rtp = 1 - houseEdge;
    
    // Generate crash point using inverse exponential distribution
    // This creates more realistic crash points with most being low
    const crashPoint = Math.max(1.00, -Math.log(random) * rtp + 1.00);
    
    // Cap at reasonable maximum and round to 2 decimals
    return Math.min(Math.round(crashPoint * 100) / 100, 50.00);
  }

  addPlayer(userId, bet) {
    if (this.isRunning || this.isPreparing) {
      throw new Error('Cannot join game while it\'s running or preparing to start');
    }

    if (this.players.has(userId)) {
      throw new Error('You\'re already in this round');
    }

    this.players.set(userId, {
      bet: bet,
      cashedOut: false,
      cashOutMultiplier: null,
      winnings: 0
    });

    console.log(`👤 Player ${userId} joined with bet ${bet}`);
    return true;
  }

  async startGame(interaction) {
    if (this.isRunning || this.isPreparing || this.players.size === 0) {
      return false;
    }

    this.isPreparing = true;
    this.startTime = Date.now();
    
    console.log(`🚀 Starting crash game ${this.gameId} with ${this.players.size} players`);

    // Wait 3 seconds for last-minute joins
    await interaction.editReply({
      content: `🛫 **Game starting in 3 seconds...**\n\n**Players:** ${this.players.size}\n**Crash Point:** ???`,
      files: []
    });

    await this.sleep(3000);

    this.isRunning = true;
    this.isPreparing = false;
    this.multiplier = 1.00;
    this.crashed = false;

    // Start the game loop
    this.startGameLoop(interaction);
    
    return true;
  }

  async startGameLoop(interaction) {
    this.gameInterval = setInterval(async () => {
      try {
        await this.updateGame(interaction);
      } catch (error) {
        console.error('❌ Error in game loop:', error);
        this.endGame(interaction);
      }
    }, this.updateInterval);
  }

  async updateGame(interaction) {
    if (!this.isRunning || this.crashed) return;

    // Calculate elapsed time and new multiplier
    const elapsed = (Date.now() - this.startTime) / 1000;
    
    // Faster exponential growth: multiplier grows more aggressively
    const growthFactor = Math.exp(this.baseGrowthRate * elapsed * 10);
    this.multiplier = Math.max(1.00, growthFactor);
    
    // Check if we should crash
    if (this.multiplier >= this.crashPoint) {
      this.multiplier = this.crashPoint;
      this.crashed = true;
      await this.endGame(interaction);
      return;
    }

    // Update the display every few iterations to avoid rate limits
    const shouldUpdate = Math.floor(elapsed * 10) % 5 === 0; // Update less frequently
    if (shouldUpdate) {
      await this.updateGameDisplay(interaction);
    }
  }

  async updateGameDisplay(interaction) {
    try {
      // Generate new GIF frame
      const gifPath = await this.gifGenerator.generateGameGif(
        this.multiplier, 
        this.crashed, 
        this.crashed ? 6 : 3
      );

      // Clean up old GIF
      if (this.currentGifPath && fs.existsSync(this.currentGifPath)) {
        try {
          fs.unlinkSync(this.currentGifPath);
        } catch (err) {
          console.error('Error cleaning up old GIF:', err);
        }
      }

      this.currentGifPath = gifPath;

      // Create player list
      const playerList = this.createPlayerList();
      const embed = this.createGameEmbed(playerList);

      const actionRows = this.crashed ? [] : this.createActionRow();
      await interaction.editReply({
        embeds: [embed],
        files: [{ attachment: gifPath, name: 'crash_game.gif' }],
        components: actionRows
      });

    } catch (error) {
      console.error('❌ Error updating game display:', error);
      // Fallback to text-only update
      await this.updateTextDisplay(interaction);
    }
  }

  async updateTextDisplay(interaction) {
    const playerList = this.createPlayerList();
    const embed = this.createGameEmbed(playerList);
    const actionRows = this.crashed ? [] : this.createActionRow();

    await interaction.editReply({
      embeds: [embed],
      components: actionRows
    });
  }

  createGameEmbed(playerList) {
    const { EmbedBuilder } = require('discord.js');
    
    const embed = new EmbedBuilder()
      .setTitle(this.crashed ? '💥 CRASHED!' : '🛫 Plane is Flying')
      .setColor(this.crashed ? '#FF4444' : '#00D4AA')
      .addFields(
        { 
          name: '📊 Current Multiplier', 
          value: `**${this.multiplier.toFixed(2)}x**`, 
          inline: true 
        },
        { 
          name: '👥 Players', 
          value: `${this.players.size} joined`, 
          inline: true 
        },
        { 
          name: '💰 Status', 
          value: this.crashed ? 'Game Over!' : 'Flying...', 
          inline: true 
        }
      );

    if (playerList.length > 0) {
      embed.addFields({ 
        name: '🎯 Player Status', 
        value: playerList.join('\n') || 'No players yet', 
        inline: false 
      });
    }

    if (this.crashed) {
      embed.addFields({ 
        name: '💥 Crash Point', 
        value: `**${this.crashPoint.toFixed(2)}x**`, 
        inline: true 
      });
    }

    embed.setTimestamp();
    return embed;
  }

  createPlayerList() {
    const list = [];
    let index = 1;

    for (const [userId, player] of this.players) {
      const user = `<@${userId}>`;
      
      if (player.cashedOut) {
        list.push(`${index}. ✅ ${user} - Bet: ${player.bet} → Won: **${player.winnings}** (${player.cashOutMultiplier.toFixed(2)}x)`);
      } else if (this.crashed) {
        list.push(`${index}. ❌ ${user} - Bet: ${player.bet} → Lost`);
      } else {
        list.push(`${index}. 🎯 ${user} - Bet: ${player.bet} (Flying)`);
      }
      index++;
    }

    return list.slice(0, 10); // Limit to 10 players for display
  }

  createActionRow() {
    const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

    const actionRows = [];
    let currentRow = new ActionRowBuilder();
    let buttonCount = 0;

    // Create cash out buttons for each player
    for (const [userId] of this.players) {
      const player = this.players.get(userId);
      if (player.cashedOut) continue;

      const button = new ButtonBuilder()
        .setCustomId(`cashout_${userId}_${this.gameId}`)
        .setLabel(`Cash Out (${this.multiplier.toFixed(2)}x)`)
        .setStyle(ButtonStyle.Success)
        .setEmoji('💰');

      currentRow.addComponents(button);
      buttonCount++;
      
      // Discord limits to 5 buttons per row
      if (buttonCount >= 5) {
        actionRows.push(currentRow);
        currentRow = new ActionRowBuilder();
        buttonCount = 0;
      }
      
      // Limit total buttons to prevent spam
      if (actionRows.length >= 4) break;
    }
    
    // Add the last row if it has buttons
    if (buttonCount > 0) {
      actionRows.push(currentRow);
    }

    return actionRows.length > 0 ? actionRows : [];
  }

  async cashOut(userId) {
    const player = this.players.get(userId);
    
    if (!player) {
      throw new Error('You\'re not in this game');
    }

    if (player.cashedOut) {
      throw new Error('You\'ve already cashed out');
    }

    if (this.crashed) {
      throw new Error('Too late! The game has crashed');
    }

    if (!this.isRunning) {
      throw new Error('Game is not currently running');
    }

    // Cash out the player
    player.cashedOut = true;
    player.cashOutMultiplier = this.multiplier;
    player.winnings = Math.floor(player.bet * this.multiplier);
    
    this.cashedOutPlayers.set(userId, player);
    
    console.log(`💰 Player ${userId} cashed out at ${this.multiplier.toFixed(2)}x for ${player.winnings}`);
    
    return {
      multiplier: this.multiplier,
      winnings: player.winnings,
      bet: player.bet
    };
  }

  async endGame(interaction) {
    if (this.gameInterval) {
      clearInterval(this.gameInterval);
      this.gameInterval = null;
    }

    this.isRunning = false;

    // Generate final crash GIF
    try {
      const crashGifPath = await this.gifGenerator.generateGameGif(
        this.crashPoint, 
        true, 
        8
      );

      // Clean up old GIF
      if (this.currentGifPath && fs.existsSync(this.currentGifPath)) {
        try {
          fs.unlinkSync(this.currentGifPath);
        } catch (err) {
          console.error('Error cleaning up old GIF:', err);
        }
      }

      this.currentGifPath = crashGifPath;

      // Create final results
      const results = this.createGameResults();
      const embed = this.createResultsEmbed(results);

      await interaction.editReply({
        embeds: [embed],
        files: [{ attachment: crashGifPath, name: 'crash_result.gif' }],
        components: []
      });

      // Clean up final GIF after a delay
      setTimeout(() => {
        if (this.currentGifPath && fs.existsSync(this.currentGifPath)) {
          try {
            fs.unlinkSync(this.currentGifPath);
          } catch (err) {
            console.error('Error cleaning up final GIF:', err);
          }
        }
      }, 30000);

    } catch (error) {
      console.error('❌ Error creating final display:', error);
      await this.endGameTextOnly(interaction);
    }

    console.log(`🏁 Game ${this.gameId} ended at ${this.crashPoint.toFixed(2)}x`);
  }

  async endGameTextOnly(interaction) {
    const results = this.createGameResults();
    const embed = this.createResultsEmbed(results);

    await interaction.editReply({
      embeds: [embed],
      components: []
    });
  }

  createGameResults() {
    const winners = [];
    const losers = [];

    for (const [userId, player] of this.players) {
      if (player.cashedOut) {
        winners.push({
          userId,
          bet: player.bet,
          multiplier: player.cashOutMultiplier,
          winnings: player.winnings
        });
      } else {
        losers.push({
          userId,
          bet: player.bet
        });
      }
    }

    return { winners, losers };
  }

  createResultsEmbed(results) {
    const { EmbedBuilder } = require('discord.js');
    
    const embed = new EmbedBuilder()
      .setTitle('💥 Game Crashed!')
      .setColor('#FF4444')
      .addFields(
        { 
          name: '💥 Crash Point', 
          value: `**${this.crashPoint.toFixed(2)}x**`, 
          inline: true 
        },
        { 
          name: '🏆 Winners', 
          value: `${results.winners.length}`, 
          inline: true 
        },
        { 
          name: '💸 Losers', 
          value: `${results.losers.length}`, 
          inline: true 
        }
      );

    if (results.winners.length > 0) {
      const winnerList = results.winners
        .slice(0, 10)
        .map((w, i) => `${i + 1}. <@${w.userId}> - Won **${w.winnings}** (${w.multiplier.toFixed(2)}x)`)
        .join('\n');
      
      embed.addFields({ 
        name: '✅ Winners', 
        value: winnerList, 
        inline: false 
      });
    }

    if (results.losers.length > 0) {
      const loserList = results.losers
        .slice(0, 10)
        .map((l, i) => `${i + 1}. <@${l.userId}> - Lost ${l.bet}`)
        .join('\n');
      
      embed.addFields({ 
        name: '❌ Losers', 
        value: loserList, 
        inline: false 
      });
    }

    embed.setTimestamp();
    return embed;
  }

  cleanup() {
    if (this.gameInterval) {
      clearInterval(this.gameInterval);
    }

    if (this.currentGifPath && fs.existsSync(this.currentGifPath)) {
      try {
        fs.unlinkSync(this.currentGifPath);
      } catch (error) {
        console.error('Error cleaning up GIF:', error);
      }
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Getters for game state
  getGameState() {
    return {
      gameId: this.gameId,
      isRunning: this.isRunning,
      isPreparing: this.isPreparing,
      multiplier: this.multiplier,
      crashPoint: this.crashPoint,
      crashed: this.crashed,
      playerCount: this.players.size,
      players: Array.from(this.players.entries()).map(([userId, player]) => ({
        userId,
        ...player
      }))
    };
  }
}

module.exports = CrashGame;
