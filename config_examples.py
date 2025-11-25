"""
配置示例文件 - 展示不同的游戏难度配置
复制这些配置到 config.py 来改变游戏难度
"""

# ============================================================================
# 简单模式 - 适合新手玩家
# ============================================================================
EASY_MODE = {
    'PLAYER': {
        'radius': 8,
        'gravity': 0.4,
        'max_jump_power': 30,
        'charge_speed': 0.5,
    },
    'PLATFORM': {
        'min_width': 100,
        'max_width': 140,
        'height': 15,
        'min_distance': 40,
        'max_distance': 70,
        'special_rate': 0.1,
    },
}

# ============================================================================
# 正常模式（默认）
# ============================================================================
NORMAL_MODE = {
    'PLAYER': {
        'radius': 8,
        'gravity': 0.6,
        'max_jump_power': 25,
        'charge_speed': 0.5,
    },
    'PLATFORM': {
        'min_width': 60,
        'max_width': 90,
        'height': 15,
        'min_distance': 60,
        'max_distance': 100,
        'special_rate': 0.2,
    },
}

# ============================================================================
# 困难模式 - 适合高手玩家
# ============================================================================
HARD_MODE = {
    'PLAYER': {
        'radius': 8,
        'gravity': 0.8,
        'max_jump_power': 20,
        'charge_speed': 0.6,
    },
    'PLATFORM': {
        'min_width': 40,
        'max_width': 60,
        'height': 15,
        'min_distance': 80,
        'max_distance': 120,
        'special_rate': 0.3,
    },
}

# ============================================================================
# 地狱模式 - 只为真正的高手
# ============================================================================
HELL_MODE = {
    'PLAYER': {
        'radius': 6,
        'gravity': 1.0,
        'max_jump_power': 18,
        'charge_speed': 0.7,
    },
    'PLATFORM': {
        'min_width': 30,
        'max_width': 50,
        'height': 10,
        'min_distance': 90,
        'max_distance': 140,
        'special_rate': 0.4,
    },
}

# ============================================================================
# 无限模式 - 随着时间增加难度
# ============================================================================
EXTREME_MODE = {
    'PLAYER': {
        'radius': 5,
        'gravity': 1.2,
        'max_jump_power': 15,
        'charge_speed': 0.8,
    },
    'PLATFORM': {
        'min_width': 20,
        'max_width': 40,
        'height': 8,
        'min_distance': 100,
        'max_distance': 150,
        'special_rate': 0.5,
    },
}

# ============================================================================
# 使用说明
# ============================================================================
USAGE = """
使用这些配置示例的步骤：

1. 在 config.py 中找到 PLAYER 和 PLATFORM 字典
2. 用这些示例中的配置替换
3. 重启游戏

例如，要使用困难模式，将以下代码复制到 config.py：

PLAYER = {
    'radius': 8,
    'gravity': 0.8,
    'max_jump_power': 20,
    'charge_speed': 0.6,
}

PLATFORM = {
    'min_width': 40,
    'max_width': 60,
    'height': 15,
    'min_distance': 80,
    'max_distance': 120,
    'special_rate': 0.3,
}
"""

# 参数说明
PARAMETER_GUIDE = {
    'PLAYER': {
        'radius': '玩家的圆形半径，越小越难控制',
        'gravity': '重力加速度，越大掉落越快',
        'max_jump_power': '最大跳跃力度，越小跳跃距离越短',
        'charge_speed': '充能速度，越快充能越快',
    },
    'PLATFORM': {
        'min_width': '平台最小宽度，越小越难着陆',
        'max_width': '平台最大宽度，越大越容易着陆',
        'height': '平台高度，建议不改',
        'min_distance': '平台最小间距，越大跳跃越困难',
        'max_distance': '平台最大间距，越大需要力度越大',
        'special_rate': '特殊平台出现率 (0-1)，越高越多',
    },
}


if __name__ == "__main__":
    print(USAGE)
    print("\n参数说明:")
    for category, params in PARAMETER_GUIDE.items():
        print(f"\n{category}:")
        for param, description in params.items():
            print(f"  - {param}: {description}")
