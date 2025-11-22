const express = require('express');
const WebSocket = require('ws');
const http = require('http');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 8080;
const GRID_WIDTH = 100;
const GRID_HEIGHT = 100;
const INITIAL_SNAKE_LENGTH = 5;
const FOOD_COUNT = 50;
const GAME_SPEED = 100; // ms per game tick

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Serve index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Game state
const gameState = {
  snakes: {},
  food: [],
  width: GRID_WIDTH,
  height: GRID_HEIGHT,
};

// Initialize food
function generateFood() {
  return {
    x: Math.floor(Math.random() * GRID_WIDTH),
    y: Math.floor(Math.random() * GRID_HEIGHT),
  };
}

function initializeFood() {
  gameState.food = [];
  for (let i = 0; i < FOOD_COUNT; i++) {
    gameState.food.push(generateFood());
  }
}

initializeFood();

// Player class
class Snake {
  constructor(id, name) {
    this.id = id;
    this.name = name;
    this.color = `hsl(${Math.random() * 360}, 100%, 50%)`;
    this.body = [];
    this.direction = { x: 1, y: 0 };
    this.nextDirection = { x: 1, y: 0 };
    this.score = 0;
    this.alive = true;

    // Random starting position
    const x = Math.floor(Math.random() * (GRID_WIDTH - INITIAL_SNAKE_LENGTH));
    const y = Math.floor(Math.random() * GRID_HEIGHT);

    for (let i = 0; i < INITIAL_SNAKE_LENGTH; i++) {
      this.body.push({ x: x + INITIAL_SNAKE_LENGTH - i - 1, y });
    }
  }

  update() {
    if (!this.alive) return;

    this.direction = { ...this.nextDirection };

    const head = this.body[0];
    const newHead = {
      x: (head.x + this.direction.x + GRID_WIDTH) % GRID_WIDTH,
      y: (head.y + this.direction.y + GRID_HEIGHT) % GRID_HEIGHT,
    };

    // Check collision with walls (via teleportation is handled above)
    // Check collision with self
    for (let segment of this.body) {
      if (newHead.x === segment.x && newHead.y === segment.y) {
        this.alive = false;
        return;
      }
    }

    // Check collision with other snakes
    for (let otherId in gameState.snakes) {
      if (otherId !== this.id) {
        const otherSnake = gameState.snakes[otherId];
        for (let segment of otherSnake.body) {
          if (newHead.x === segment.x && newHead.y === segment.y) {
            this.alive = false;
            return;
          }
        }
      }
    }

    this.body.unshift(newHead);

    // Check if head collides with food
    let foodEaten = false;
    for (let i = 0; i < gameState.food.length; i++) {
      if (gameState.food[i].x === newHead.x && gameState.food[i].y === newHead.y) {
        gameState.food.splice(i, 1);
        gameState.food.push(generateFood());
        this.score += 10;
        foodEaten = true;
        break;
      }
    }

    if (!foodEaten && this.body.length > INITIAL_SNAKE_LENGTH) {
      this.body.pop();
    }
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      color: this.color,
      body: this.body,
      score: this.score,
      alive: this.alive,
    };
  }
}

// WebSocket connection handling
wss.on('connection', (ws) => {
  const playerId = Math.random().toString(36).substring(7);
  let snake = null;

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);

      if (message.type === 'join') {
        const playerName = message.name || `Player${playerId.substring(0, 4)}`;
        snake = new Snake(playerId, playerName);
        gameState.snakes[playerId] = snake;

        ws.send(JSON.stringify({
          type: 'joined',
          playerId,
          gridWidth: GRID_WIDTH,
          gridHeight: GRID_HEIGHT,
        }));

        broadcast({
          type: 'playerJoined',
          player: snake.toJSON(),
        });
      } else if (message.type === 'move') {
        if (snake && snake.alive) {
          const { x, y } = message.direction;
          if ((x !== 0 || y !== 0) && (Math.abs(x) + Math.abs(y) === 1)) {
            if (!(snake.direction.x === -x && snake.direction.y === -y)) {
              snake.nextDirection = { x, y };
            }
          }
        }
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  });

  ws.on('close', () => {
    if (snake) {
      delete gameState.snakes[playerId];
      broadcast({
        type: 'playerLeft',
        playerId,
      });
    }
  });
});

function broadcast(message) {
  const data = JSON.stringify(message);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  });
}

function gameLoop() {
  // Update all snakes
  for (let id in gameState.snakes) {
    gameState.snakes[id].update();
  }

  // Broadcast game state
  broadcast({
    type: 'gameState',
    snakes: Object.values(gameState.snakes).map(s => s.toJSON()),
    food: gameState.food,
  });

  // Check for winner (only one snake alive)
  const aliveSnakes = Object.values(gameState.snakes).filter(s => s.alive);
  if (aliveSnakes.length <= 1 && Object.keys(gameState.snakes).length > 1) {
    broadcast({
      type: 'gameOver',
      winner: aliveSnakes.length === 1 ? aliveSnakes[0].toJSON() : null,
    });

    // Reset game
    gameState.snakes = {};
    initializeFood();
  }
}

// Start game loop
setInterval(gameLoop, GAME_SPEED);

server.listen(PORT, () => {
  console.log(`Snake Battle server running on http://localhost:${PORT}`);
});
