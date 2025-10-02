# Discord Crash Game Bot 🛫

A Discord bot that hosts a "Crash" gambling game with animated plane GIFs, similar to popular crash games on gambling platforms.

## Features

- 🛫 **Animated Plane GIFs**: Real-time generated GIFs showing plane takeoff and crash
- 🎮 **Multiplayer Support**: Multiple players can join each round
- 💰 **Cash Out System**: Players can cash out before the crash to secure winnings
- 📊 **User Statistics**: Balance tracking, win/loss records, and achievements
- 🏆 **Ranking System**: Player ranks based on balance and performance
- 🔒 **Provably Fair**: Cryptographically secure random crash points
- 🌐 **Multi-Server**: Works independently across multiple Discord servers

## Game Rules

1. Players join a round using `/crash <bet>`
2. The plane takes off and the multiplier increases over time
3. Players can cash out at any time to lock in their winnings (bet × current multiplier)
4. At a random multiplier, the plane crashes
5. Players who didn't cash out before the crash lose their bet
6. Winners receive their winnings, losers lose their bet

## Commands

- `/crash <bet>` - Join the current round with a bet (10-10,000 coins)
- `/balance` - Check your current balance and basic stats
- `/stats` - View detailed statistics and achievements

## Setup for Development

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd plane
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your Discord bot token
   ```

4. **Create Discord Application**
   - Go to https://discord.com/developers/applications
   - Create a new application
   - Go to "Bot" section and create a bot
   - Copy the token and add it to your `.env` file
   - Enable necessary intents (Guilds, Guild Messages, Message Content)

5. **Run the bot**
   ```bash
   npm start
   ```

## Deployment on Render.com

### Prerequisites
- Discord bot application with token
- Render.com account

### Steps

1. **Fork/Upload this repository to GitHub**

2. **Create a new Web Service on Render.com**
   - Connect your GitHub repository
   - Use the following settings:
     - **Environment**: Node
     - **Build Command**: `npm install`
     - **Start Command**: `npm start`
     - **Port**: 1000 (automatically detected from PORT env var)

3. **Set Environment Variables**
   Add these environment variables in Render.com dashboard:
   - `DISCORD_TOKEN` - Your Discord bot token
   - `PORT` - 1000 (will be set automatically by Render)

4. **Deploy**
   - Click "Create Web Service"
   - Wait for deployment to complete
   - Your bot should come online automatically

5. **Invite Bot to Discord Server**
   - Go to Discord Developer Portal
   - OAuth2 → URL Generator
   - Select scopes: `bot`, `applications.commands`
   - Select permissions: `Send Messages`, `Use Slash Commands`, `Attach Files`
   - Use the generated URL to invite your bot

## Technical Details

### Architecture
- **index.js**: Main entry point with Express server for health checks
- **GameManager.js**: Manages multiple games across servers and user data
- **CrashGame.js**: Core game logic with exponential multiplier growth
- **GifGenerator.js**: Creates animated GIFs using Canvas API
- **commandHandler.js**: Discord slash command registration

### Game Mathematics
- **Crash Point Generation**: Uses cryptographically secure RNG with exponential distribution
- **House Edge**: 1% (99% RTP) built into crash point calculation
- **Multiplier Growth**: Exponential formula: `1 + (e^(growth_rate × time) - 1) × scale_factor`
- **Update Frequency**: 150ms intervals for smooth animation

### File Management
- Temporary GIF files are automatically cleaned up
- Old files deleted after 10 minutes
- Memory-efficient GIF generation with frame limiting

### Multi-Server Support
- Each server/channel combination gets independent game instances
- User balances and stats are global across all servers
- Automatic cleanup of inactive games

## Configuration

The bot can be configured via environment variables:

```env
# Core Settings
DISCORD_TOKEN=your_bot_token
PORT=1000

# Game Balance
DEFAULT_BALANCE=1000
MAX_BALANCE=1000000
MIN_BET=10
MAX_BET=10000

# Game Mechanics
GAME_UPDATE_INTERVAL=150
BASE_GROWTH_RATE=0.00006
HOUSE_EDGE=0.01
```

## API Endpoints

The bot includes a simple HTTP server for health checks:

- `GET /` - Bot status and timestamp
- `GET /health` - Health check with uptime

## Limitations & Future Improvements

### Current Limitations
- In-memory storage (data resets on restart)
- No database persistence
- Limited to 5 cash-out buttons per round (Discord limitation)

### Future Improvements
- Database integration for persistent user data
- Admin commands for balance management
- Leaderboards and tournaments
- Daily/weekly bonuses
- More sophisticated anti-cheat measures
- Custom crash point seeds for provable fairness
- WebSocket integration for real-time updates

## Troubleshooting

### Common Issues

**Bot doesn't respond to commands:**
- Check if bot has proper permissions
- Ensure slash commands are registered (check logs)
- Verify bot token is correct

**GIF generation fails:**
- Canvas dependencies might not be installed correctly on Render
- Fallback to text-only display will be used

**Games not starting:**
- Check if multiple users are trying to join
- Verify user has sufficient balance
- Look at console logs for detailed errors

**Memory issues on Render:**
- Temporary files should auto-cleanup
- Consider reducing GIF frame count or size
- Monitor resource usage in Render dashboard

### Debug Mode
Enable detailed logging by checking console output in Render.com logs.

## License

MIT License - Feel free to modify and distribute.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Support

For issues and questions:
- Check the troubleshooting section
- Review console logs
- Create an issue on GitHub

---

**⚠️ Disclaimer**: This is for educational and entertainment purposes. Always gamble responsibly and within your means. This bot uses virtual currency only.