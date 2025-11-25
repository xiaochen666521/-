"""
游戏配置文件
"""

SCREEN_WIDTH = 400
SCREEN_HEIGHT = 600
FPS = 60
TITLE = "跳一跳"

COLORS = {
    'white': (255, 255, 255),
    'black': (0, 0, 0),
    'red': (255, 0, 0),
    'green': (0, 200, 0),
    'blue': (100, 150, 255),
    'yellow': (255, 255, 0),
    'dark_gray': (50, 50, 50),
}

PLAYER = {
    'radius': 8,
    'gravity': 0.6,
    'max_jump_power': 25,
    'charge_speed': 0.5,
}

PLATFORM = {
    'min_width': 60,
    'max_width': 90,
    'height': 15,
    'min_distance': 60,
    'max_distance': 100,
    'special_rate': 0.2,
}

GAME = {
    'camera_offset': 200,
    'platform_render_buffer': 100,
}
