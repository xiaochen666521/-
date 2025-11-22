class SnakeBattleGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.ws = null;
    this.playerId = null;
    this.gameState = {
      snakes: {},
      food: [],
    };
    this.mySnake = null;
    this.gridWidth = 100;
    this.gridHeight = 100;
    this.gameStarted = false;

    this.setupEventListeners();
    this.connectToServer();
  }

  setupEventListeners() {
    document.getElementById('joinButton').addEventListener('click', () => this.joinGame());
    document.getElementById('playerNameInput').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.joinGame();
    });

    document.addEventListener('keydown', (e) => this.handleKeyPress(e));
    this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
  }

  connectToServer() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;

    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      this.updateConnectionStatus(true);
    };

    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      this.updateConnectionStatus(false);
    };

    this.ws.onclose = () => {
      this.updateConnectionStatus(false);
      setTimeout(() => this.connectToServer(), 3000);
    };
  }

  handleMessage(message) {
    switch (message.type) {
      case 'joined':
        this.playerId = message.playerId;
        this.gridWidth = message.gridWidth;
        this.gridHeight = message.gridHeight;
        this.gameStarted = true;
        this.hideJoinPanel();
        break;

      case 'gameState':
        this.gameState.snakes = {};
        message.snakes.forEach((snake) => {
          this.gameState.snakes[snake.id] = snake;
          if (snake.id === this.playerId) {
            this.mySnake = snake;
            this.updatePlayerInfo();
          }
        });
        this.gameState.food = message.food;
        this.render();
        break;

      case 'playerJoined':
        this.gameState.snakes[message.player.id] = message.player;
        this.updateLeaderboard();
        break;

      case 'playerLeft':
        delete this.gameState.snakes[message.playerId];
        this.updateLeaderboard();
        break;

      case 'gameOver':
        this.handleGameOver(message.winner);
        break;
    }
  }

  joinGame() {
    const nameInput = document.getElementById('playerNameInput');
    const playerName = nameInput.value.trim() || `Player${Math.random().toString(36).substring(7, 11)}`;

    this.ws.send(JSON.stringify({
      type: 'join',
      name: playerName,
    }));

    nameInput.value = '';
  }

  handleKeyPress(e) {
    if (!this.gameStarted || !this.mySnake) return;

    const keyMap = {
      'ArrowUp': { x: 0, y: -1 },
      'ArrowDown': { x: 0, y: 1 },
      'ArrowLeft': { x: -1, y: 0 },
      'ArrowRight': { x: 1, y: 0 },
      'w': { x: 0, y: -1 },
      'W': { x: 0, y: -1 },
      's': { x: 0, y: 1 },
      'S': { x: 0, y: 1 },
      'a': { x: -1, y: 0 },
      'A': { x: -1, y: 0 },
      'd': { x: 1, y: 0 },
      'D': { x: 1, y: 0 },
    };

    if (keyMap[e.key]) {
      e.preventDefault();
      this.sendMove(keyMap[e.key]);
    }
  }

  handleCanvasClick(e) {
    if (!this.gameStarted || !this.mySnake) return;

    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const dx = x - centerX;
    const dy = y - centerY;

    const angle = Math.atan2(dy, dx);
    let direction = { x: 0, y: 0 };

    if (Math.abs(angle) < Math.PI / 4) {
      direction = { x: 1, y: 0 };
    } else if (Math.abs(angle) < (3 * Math.PI) / 4) {
      direction = { x: 0, y: angle > 0 ? 1 : -1 };
    } else {
      direction = { x: -1, y: 0 };
    }

    this.sendMove(direction);
  }

  sendMove(direction) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'move',
        direction,
      }));
    }
  }

  updatePlayerInfo() {
    if (!this.mySnake) return;

    document.getElementById('playerStatus').textContent = this.mySnake.alive ? '存活中' : '已死亡';
    document.getElementById('playerLength').textContent = this.mySnake.body.length;
    document.getElementById('playerScore').textContent = this.mySnake.score;

    const playerStatus = document.getElementById('playerStatus');
    playerStatus.style.color = this.mySnake.alive ? '#4CAF50' : '#f44336';
  }

  updateLeaderboard() {
    const leaderboard = document.getElementById('leaderboard');
    const snakes = Object.values(this.gameState.snakes);

    if (snakes.length === 0) {
      leaderboard.innerHTML = '<div class="empty-state">等待玩家加入...</div>';
      return;
    }

    const sortedSnakes = snakes.sort((a, b) => b.score - a.score);

    leaderboard.innerHTML = sortedSnakes
      .map((snake, index) => {
        const statusClass = snake.alive ? 'alive' : 'dead';
        return `
          <div class="leaderboard-item ${statusClass}">
            <span class="leaderboard-rank">${index + 1}</span>
            <span class="leaderboard-name" style="color: ${snake.color}; font-weight: bold;">
              ${snake.name}
            </span>
            <span class="leaderboard-score">${snake.score}</span>
          </div>
        `;
      })
      .join('');
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw grid
    this.drawGrid();

    // Draw food
    this.drawFood();

    // Draw snakes
    this.drawSnakes();

    // Update leaderboard
    this.updateLeaderboard();
  }

  drawGrid() {
    const cellWidth = this.canvas.width / this.gridWidth;
    const cellHeight = this.canvas.height / this.gridHeight;

    this.ctx.strokeStyle = '#f0f0f0';
    this.ctx.lineWidth = 0.5;

    for (let i = 0; i <= this.gridWidth; i++) {
      this.ctx.beginPath();
      this.ctx.moveTo(i * cellWidth, 0);
      this.ctx.lineTo(i * cellWidth, this.canvas.height);
      this.ctx.stroke();
    }

    for (let i = 0; i <= this.gridHeight; i++) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, i * cellHeight);
      this.ctx.lineTo(this.canvas.width, i * cellHeight);
      this.ctx.stroke();
    }
  }

  drawFood() {
    const cellWidth = this.canvas.width / this.gridWidth;
    const cellHeight = this.canvas.height / this.gridHeight;

    this.gameState.food.forEach((food) => {
      const x = food.x * cellWidth;
      const y = food.y * cellHeight;

      this.ctx.fillStyle = '#FFD700';
      this.ctx.beginPath();
      this.ctx.arc(x + cellWidth / 2, y + cellHeight / 2, cellWidth / 3, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.strokeStyle = '#FFA500';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();
    });
  }

  drawSnakes() {
    const cellWidth = this.canvas.width / this.gridWidth;
    const cellHeight = this.canvas.height / this.gridHeight;

    Object.values(this.gameState.snakes).forEach((snake) => {
      snake.body.forEach((segment, index) => {
        const x = segment.x * cellWidth;
        const y = segment.y * cellHeight;

        // Draw body
        this.ctx.fillStyle = snake.color;
        this.ctx.globalAlpha = snake.alive ? 1 : 0.5;
        this.ctx.fillRect(x + 1, y + 1, cellWidth - 2, cellHeight - 2);

        // Draw head highlight
        if (index === 0) {
          this.ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
          this.ctx.fillRect(x + 2, y + 2, cellWidth / 2 - 2, cellHeight / 2 - 2);

          // Draw eyes
          if (snake.alive) {
            this.ctx.fillStyle = 'white';
            const eyeSize = cellWidth / 8;
            this.ctx.beginPath();
            this.ctx.arc(x + cellWidth / 3, y + cellHeight / 3, eyeSize, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.beginPath();
            this.ctx.arc(x + (cellWidth * 2) / 3, y + cellHeight / 3, eyeSize, 0, Math.PI * 2);
            this.ctx.fill();
          }
        }

        this.ctx.globalAlpha = 1;
      });
    });
  }

  hideJoinPanel() {
    document.getElementById('joinPanel').classList.add('hidden');
    document.getElementById('loadingScreen').classList.add('hidden');
  }

  showJoinPanel() {
    document.getElementById('joinPanel').classList.remove('hidden');
  }

  handleGameOver(winner) {
    let message = '游戏结束！';
    if (winner) {
      message = `🎉 ${winner.name} 赢了！最终分数: ${winner.score}`;
      if (winner.id === this.playerId) {
        message = '🎉 你赢了！';
      }
    }

    alert(message);
    this.gameStarted = false;
    this.gameState.snakes = {};
    this.gameState.food = [];
    this.mySnake = null;
    this.showJoinPanel();
  }

  updateConnectionStatus(connected) {
    const status = document.getElementById('connectionStatus');
    if (connected) {
      status.textContent = '已连接';
      status.classList.add('connected');
      status.classList.remove('disconnected');
    } else {
      status.textContent = '已断开';
      status.classList.remove('connected');
      status.classList.add('disconnected');
    }
  }
}

// Initialize game when page loads
window.addEventListener('DOMContentLoaded', () => {
  new SnakeBattleGame();
});
