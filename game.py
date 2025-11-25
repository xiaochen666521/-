import pygame
import random
import sys
from config import (
    SCREEN_WIDTH, SCREEN_HEIGHT, FPS, TITLE, COLORS,
    PLAYER as PLAYER_CONFIG, PLATFORM as PLATFORM_CONFIG, GAME as GAME_CONFIG
)

pygame.init()

WHITE = COLORS['white']
BLACK = COLORS['black']
RED = COLORS['red']
GREEN = COLORS['green']
BLUE = COLORS['blue']
YELLOW = COLORS['yellow']
DARK_GRAY = COLORS['dark_gray']

screen = pygame.display.set_mode((SCREEN_WIDTH, SCREEN_HEIGHT))
pygame.display.set_caption(TITLE)
clock = pygame.time.Clock()
font_large = pygame.font.Font(None, 50)
font_medium = pygame.font.Font(None, 36)
font_small = pygame.font.Font(None, 24)


class Platform:
    def __init__(self, x, y, width=None, height=None):
        self.x = x
        self.y = y
        self.width = width or PLATFORM_CONFIG['max_width']
        self.height = height or PLATFORM_CONFIG['height']
        self.color = GREEN
        self.is_special = False

    def draw(self, surface):
        pygame.draw.rect(surface, self.color, (self.x, self.y, self.width, self.height))
        
    def check_collision(self, player):
        return (self.x < player.x + player.radius and
                self.x + self.width > player.x - player.radius and
                self.y < player.y + player.radius and
                self.y + self.height > player.y - player.radius)


class Player:
    def __init__(self):
        self.x = SCREEN_WIDTH // 2
        self.y = SCREEN_HEIGHT - 150
        self.radius = PLAYER_CONFIG['radius']
        self.vx = 0
        self.vy = 0
        self.gravity = PLAYER_CONFIG['gravity']
        self.color = BLUE
        self.on_platform = True
        self.jump_power = 0
        self.charging = False
        self.falling = False

    def start_charge(self):
        self.charging = True
        self.jump_power = 0

    def release_jump(self):
        if self.charging:
            self.charging = False
            if self.jump_power > 0:
                self.vy = -min(self.jump_power, PLAYER_CONFIG['max_jump_power'])
                self.on_platform = False
                self.falling = True

    def update(self):
        if self.charging:
            self.jump_power = min(self.jump_power + PLAYER_CONFIG['charge_speed'], 
                                 PLAYER_CONFIG['max_jump_power'])

        self.vy += self.gravity
        self.y += self.vy
        self.x += self.vx

        if self.x < self.radius:
            self.x = self.radius
            self.vx = 0
        elif self.x > SCREEN_WIDTH - self.radius:
            self.x = SCREEN_WIDTH - self.radius
            self.vx = 0

    def draw(self, surface):
        pygame.draw.circle(surface, self.color, (int(self.x), int(self.y)), self.radius)

    def check_ground_collision(self, platforms):
        for platform in platforms:
            if self.falling and self.vy > 0 and platform.check_collision(self):
                if self.y + self.radius <= platform.y + platform.height:
                    self.y = platform.y - self.radius
                    self.vy = 0
                    self.on_platform = True
                    self.falling = False
                    self.jump_power = 0
                    return True
        return False


class Game:
    def __init__(self):
        self.player = Player()
        self.platforms = []
        self.score = 0
        self.game_over = False
        self.camera_y = 0
        self.generate_initial_platforms()

    def generate_initial_platforms(self):
        self.platforms = []
        
        start_platform = Platform(SCREEN_WIDTH // 2 - 40, SCREEN_HEIGHT - 100, 80)
        self.platforms.append(start_platform)

        current_y = SCREEN_HEIGHT - 150
        for i in range(12):
            x = random.randint(30, SCREEN_WIDTH - PLATFORM_CONFIG['max_width'] - 20)
            y = current_y - random.randint(PLATFORM_CONFIG['min_distance'], PLATFORM_CONFIG['max_distance'])
            current_y = y
            
            width = random.choice(range(PLATFORM_CONFIG['min_width'], 
                                       PLATFORM_CONFIG['max_width'] + 1, 10))
            platform = Platform(x, y, width)
            
            if random.random() < PLATFORM_CONFIG['special_rate']:
                platform.color = YELLOW
                platform.is_special = True
            
            self.platforms.append(platform)

    def generate_new_platform(self, min_y):
        x = random.randint(30, SCREEN_WIDTH - PLATFORM_CONFIG['max_width'] - 20)
        y = min_y - random.randint(PLATFORM_CONFIG['min_distance'], PLATFORM_CONFIG['max_distance'])
        width = random.choice(range(PLATFORM_CONFIG['min_width'], 
                                   PLATFORM_CONFIG['max_width'] + 1, 10))
        platform = Platform(x, y, width)
        
        if random.random() < PLATFORM_CONFIG['special_rate']:
            platform.color = YELLOW
            platform.is_special = True
        
        self.platforms.append(platform)

    def update(self):
        self.player.update()

        if self.player.check_ground_collision(self.platforms):
            self.score += 1

        camera_trigger = SCREEN_HEIGHT - GAME_CONFIG['camera_offset']
        if self.player.y < self.camera_y + camera_trigger:
            self.camera_y = self.player.y - camera_trigger

        min_platform_y = min(p.y for p in self.platforms)
        render_buffer = GAME_CONFIG['platform_render_buffer']
        while min_platform_y > self.camera_y - render_buffer:
            self.generate_new_platform(min_platform_y)
            min_platform_y = min(p.y for p in self.platforms)

        self.platforms = [p for p in self.platforms if p.y < self.camera_y + SCREEN_HEIGHT + render_buffer]

        if self.player.y > self.camera_y + SCREEN_HEIGHT + render_buffer:
            self.game_over = True

    def draw(self):
        screen.fill(DARK_GRAY)

        render_buffer = GAME_CONFIG['platform_render_buffer']
        for platform in self.platforms:
            if self.camera_y - render_buffer < platform.y < self.camera_y + SCREEN_HEIGHT + render_buffer:
                screen_y = platform.y - self.camera_y
                pygame.draw.rect(screen, platform.color, 
                               (platform.x, screen_y, platform.width, platform.height))
                pygame.draw.rect(screen, BLACK, 
                               (platform.x, screen_y, platform.width, platform.height), 2)

        screen_player_y = self.player.y - self.camera_y
        pygame.draw.circle(screen, self.player.color, 
                          (int(self.player.x), int(screen_player_y)), self.player.radius)

        score_text = font_medium.render(f"Score: {self.score}", True, WHITE)
        screen.blit(score_text, (10, 10))

        if self.player.charging:
            power_width = int(self.player.jump_power * 8)
            pygame.draw.rect(screen, RED, (10, 50, power_width, 10))
            pygame.draw.rect(screen, WHITE, (10, 50, 200, 10), 2)

    def reset(self):
        self.__init__()


class GameState:
    START = 0
    PLAYING = 1
    GAME_OVER = 2


def main():
    state = GameState.START
    game = Game()

    running = True
    while running:
        clock.tick(FPS)
        
        if not running:
            break

        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.MOUSEBUTTONDOWN:
                if state == GameState.START:
                    state = GameState.PLAYING
                    game = Game()
                elif state == GameState.PLAYING:
                    game.player.start_charge()
                elif state == GameState.GAME_OVER:
                    state = GameState.START
                    game = Game()
            elif event.type == pygame.MOUSEBUTTONUP:
                if state == GameState.PLAYING:
                    game.player.release_jump()
            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    running = False

        screen.fill(DARK_GRAY)

        if state == GameState.START:
            title_text = font_large.render("JUMP JUMP", True, YELLOW)
            start_text = font_medium.render("Click to Start", True, WHITE)
            screen.blit(title_text, (SCREEN_WIDTH // 2 - title_text.get_width() // 2, 150))
            screen.blit(start_text, (SCREEN_WIDTH // 2 - start_text.get_width() // 2, 300))

        elif state == GameState.PLAYING:
            game.update()
            game.draw()
            if game.game_over:
                state = GameState.GAME_OVER

        elif state == GameState.GAME_OVER:
            game_over_text = font_large.render("GAME OVER", True, RED)
            score_text = font_medium.render(f"Score: {game.score}", True, WHITE)
            restart_text = font_small.render("Click to Restart", True, WHITE)
            screen.blit(game_over_text, (SCREEN_WIDTH // 2 - game_over_text.get_width() // 2, 150))
            screen.blit(score_text, (SCREEN_WIDTH // 2 - score_text.get_width() // 2, 250))
            screen.blit(restart_text, (SCREEN_WIDTH // 2 - restart_text.get_width() // 2, 350))

        pygame.display.flip()

    pygame.quit()
    sys.exit()


if __name__ == "__main__":
    main()
