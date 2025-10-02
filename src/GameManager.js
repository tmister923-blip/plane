const CrashGame = require('./CrashGame');
const { EmbedBuilder } = require('discord.js');

class GameManager {
  constructor() {
    // Track games per server/channel
    this.activeGames = new Map(); // `${guildId}_${channelId}` -> CrashGame
    
    // Simple in-memory user balances (in production, use a database)
    this.userBalances = new Map(); // userId -> balance
    this.userStats = new Map(); // userId -> { gamesPlayed, totalWon, totalLost, biggestWin }
    
    // Default starting balance
    this.defaultBalance = 1000;
    this.maxBalance = 1000000;
    
    console.log('🎮 Game Manager initialized');
    
    // Cleanup inactive games every 10 minutes
    setInterval(() => {
      this.cleanupInactiveGames();
    }, 10 * 60 * 1000);
  }

  async handleCrashCommand(interaction) {
    const { guildId, channelId, user } = interaction;
    const bet = interaction.options.getInteger('bet');
    const userId = user.id;
    
    try {
      // Check user balance
      const balance = this.getUserBalance(userId);
      if (balance < bet) {
        return await interaction.reply({
          content: `❌ Insufficient balance! You have **${balance}** coins but need **${bet}**.`,
          ephemeral: true
        });
      }

      // Get or create game for this channel
      const gameKey = `${guildId}_${channelId}`;
      let game = this.activeGames.get(gameKey);
      
      // If no active game or previous game ended, create new one
      if (!game || (game.crashed && !game.isRunning && !game.isPreparing)) {
        // Clean up old game if exists
        if (game) {
          game.cleanup();
        }
        
        game = new CrashGame(channelId, guildId);
        this.activeGames.set(gameKey, game);
      }

      // Try to add player to the game
      try {
        game.addPlayer(userId, bet);
        
        // Deduct bet from user balance
        this.updateUserBalance(userId, -bet);
        
        // Update stats
        this.updateUserStats(userId, 'gamesPlayed', 1);
        
      } catch (error) {
        return await interaction.reply({
          content: `❌ ${error.message}`,
          ephemeral: true
        });
      }

      // Reply with game lobby or start game
      if (!game.isRunning && !game.isPreparing) {
        await this.sendGameLobby(interaction, game);
        
        // Auto-start game after 10 seconds if players joined
        setTimeout(async () => {
          if (game.players.size > 0 && !game.isRunning && !game.isPreparing) {
            try {
              await game.startGame(interaction);
            } catch (error) {
              console.error('Error auto-starting game:', error);
            }
          }
        }, 10000);
        
      } else {
        await interaction.reply({
          content: `✅ You joined the round with a bet of **${bet}**! The game is ${game.isPreparing ? 'starting soon' : 'already running'}.`,
          ephemeral: true
        });
      }

    } catch (error) {
      console.error('Error handling crash command:', error);
      await interaction.reply({
        content: '❌ An error occurred while processing your bet. Please try again.',
        ephemeral: true
      });
    }
  }

  async sendGameLobby(interaction, game) {
    const embed = new EmbedBuilder()
      .setTitle('🛫 Crash Game Lobby')
      .setDescription('Players are joining... Game will start automatically in 10 seconds!')
      .setColor('#00D4AA')
      .addFields(
        { name: '👥 Players', value: `${game.players.size} joined`, inline: true },
        { name: '⏱️ Status', value: 'Waiting for players...', inline: true },
        { name: '💡 How to Play', value: 'The plane will take off and the multiplier will increase. Cash out before it crashes to win!', inline: false }
      )
      .setFooter({ text: 'Use /crash <bet> to join!' })
      .setTimestamp();

    await interaction.reply({
      embeds: [embed]
    });
  }

  async handleCashOut(interaction, userId, gameId) {
    try {
      // Find the game
      const game = Array.from(this.activeGames.values()).find(g => g.gameId === gameId);
      
      if (!game) {
        return await interaction.reply({
          content: '❌ Game not found or has ended.',
          ephemeral: true
        });
      }

      // Check if the button presser is the correct user
      if (interaction.user.id !== userId) {
        return await interaction.reply({
          content: '❌ This cash out button is not for you!',
          ephemeral: true
        });
      }

      // Try to cash out
      const result = await game.cashOut(userId);
      
      // Update user balance with winnings
      this.updateUserBalance(userId, result.winnings);
      
      // Update user stats
      this.updateUserStats(userId, 'totalWon', result.winnings);
      if (result.winnings > (this.getUserStats(userId).biggestWin || 0)) {
        this.updateUserStats(userId, 'biggestWin', result.winnings);
      }

      await interaction.reply({
        content: `💰 **Cashed out successfully!**\n` +
                `Multiplier: **${result.multiplier.toFixed(2)}x**\n` +
                `Bet: ${result.bet} → Winnings: **${result.winnings}**\n` +
                `Profit: **${result.winnings - result.bet}**`,
        ephemeral: true
      });

    } catch (error) {
      console.error('Error handling cash out:', error);
      
      // Update user stats for losses when they miss the cash out
      if (error.message.includes('crashed')) {
        // The bet was already deducted when they joined, just update loss stats
        const player = Array.from(this.activeGames.values())
          .find(g => g.gameId === gameId)?.players.get(userId);
        
        if (player) {
          this.updateUserStats(userId, 'totalLost', player.bet);
        }
      }

      await interaction.reply({
        content: `❌ ${error.message}`,
        ephemeral: true
      });
    }
  }

  async handleBalanceCommand(interaction) {
    const userId = interaction.user.id;
    const balance = this.getUserBalance(userId);
    const stats = this.getUserStats(userId);

    const embed = new EmbedBuilder()
      .setTitle('💰 Your Balance')
      .setColor('#00D4AA')
      .addFields(
        { name: '💵 Current Balance', value: `**${balance}** coins`, inline: true },
        { name: '🎮 Games Played', value: `${stats.gamesPlayed || 0}`, inline: true },
        { name: '🏆 Biggest Win', value: `${stats.biggestWin || 0} coins`, inline: true },
        { name: '📈 Total Won', value: `${stats.totalWon || 0} coins`, inline: true },
        { name: '📉 Total Lost', value: `${stats.totalLost || 0} coins`, inline: true },
        { name: '💡 Daily Bonus', value: 'Coming soon!', inline: true }
      )
      .setFooter({ text: 'Use /crash <bet> to start playing!' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  }

  async handleStatsCommand(interaction) {
    const userId = interaction.user.id;
    const stats = this.getUserStats(userId);
    const balance = this.getUserBalance(userId);

    // Calculate some additional stats
    const netProfit = (stats.totalWon || 0) - (stats.totalLost || 0);
    const winRate = stats.gamesPlayed > 0 ? 
      ((stats.gamesPlayed - (stats.totalLost > 0 ? 1 : 0)) / stats.gamesPlayed * 100).toFixed(1) : 0;

    const embed = new EmbedBuilder()
      .setTitle('📊 Your Crash Stats')
      .setColor('#FFD700')
      .addFields(
        { name: '💰 Current Balance', value: `${balance} coins`, inline: true },
        { name: '🎮 Games Played', value: `${stats.gamesPlayed || 0}`, inline: true },
        { name: '📈 Net Profit', value: `${netProfit >= 0 ? '+' : ''}${netProfit} coins`, inline: true },
        { name: '🏆 Biggest Win', value: `${stats.biggestWin || 0} coins`, inline: true },
        { name: '📊 Total Won', value: `${stats.totalWon || 0} coins`, inline: true },
        { name: '📉 Total Lost', value: `${stats.totalLost || 0} coins`, inline: true },
        { name: '🎯 Win Rate', value: `${winRate}%`, inline: true },
        { name: '🚀 Rank', value: this.getUserRank(userId), inline: true },
        { name: '🏅 Achievement', value: this.getUserAchievement(stats), inline: true }
      )
      .setFooter({ text: 'Keep playing to improve your stats!' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // User balance management
  getUserBalance(userId) {
    if (!this.userBalances.has(userId)) {
      this.userBalances.set(userId, this.defaultBalance);
    }
    return this.userBalances.get(userId);
  }

  updateUserBalance(userId, amount) {
    const currentBalance = this.getUserBalance(userId);
    const newBalance = Math.max(0, Math.min(this.maxBalance, currentBalance + amount));
    this.userBalances.set(userId, newBalance);
    
    console.log(`💰 User ${userId} balance: ${currentBalance} → ${newBalance} (${amount >= 0 ? '+' : ''}${amount})`);
    return newBalance;
  }

  // User stats management
  getUserStats(userId) {
    if (!this.userStats.has(userId)) {
      this.userStats.set(userId, {
        gamesPlayed: 0,
        totalWon: 0,
        totalLost: 0,
        biggestWin: 0
      });
    }
    return this.userStats.get(userId);
  }

  updateUserStats(userId, stat, value) {
    const stats = this.getUserStats(userId);
    
    if (stat === 'gamesPlayed' || stat === 'totalWon' || stat === 'totalLost') {
      stats[stat] = (stats[stat] || 0) + value;
    } else {
      stats[stat] = value;
    }
    
    this.userStats.set(userId, stats);
  }

  getUserRank(userId) {
    const balance = this.getUserBalance(userId);
    
    if (balance >= 100000) return 'Diamond 💎';
    if (balance >= 50000) return 'Platinum 🏆';
    if (balance >= 20000) return 'Gold 🥇';
    if (balance >= 10000) return 'Silver 🥈';
    if (balance >= 5000) return 'Bronze 🥉';
    return 'Rookie 🔰';
  }

  getUserAchievement(stats) {
    if ((stats.biggestWin || 0) >= 50000) return 'High Roller 🎰';
    if ((stats.gamesPlayed || 0) >= 100) return 'Veteran Player 🎖️';
    if ((stats.totalWon || 0) >= 20000) return 'Winner 🏆';
    if ((stats.gamesPlayed || 0) >= 50) return 'Regular Player 🎮';
    if ((stats.gamesPlayed || 0) >= 10) return 'Getting Started 📈';
    return 'Newbie 🌟';
  }

  // Cleanup and maintenance
  cleanupInactiveGames() {
    const now = Date.now();
    const inactiveThreshold = 30 * 60 * 1000; // 30 minutes

    for (const [gameKey, game] of this.activeGames) {
      // Remove games that ended more than 30 minutes ago
      if (game.crashed && !game.isRunning && 
          (now - (game.startTime || 0)) > inactiveThreshold) {
        
        console.log(`🧹 Cleaning up inactive game: ${gameKey}`);
        game.cleanup();
        this.activeGames.delete(gameKey);
      }
    }
  }

  // Admin/Debug methods
  getGameStats() {
    return {
      activeGames: this.activeGames.size,
      totalUsers: this.userBalances.size,
      gamesData: Array.from(this.activeGames.entries()).map(([key, game]) => ({
        key,
        state: game.getGameState()
      }))
    };
  }

  // Graceful shutdown
  shutdown() {
    console.log('🛑 Shutting down Game Manager...');
    
    // Cleanup all active games
    for (const [gameKey, game] of this.activeGames) {
      console.log(`🧹 Cleaning up game: ${gameKey}`);
      game.cleanup();
    }
    
    this.activeGames.clear();
    console.log('✅ Game Manager shutdown complete');
  }
}

module.exports = GameManager;