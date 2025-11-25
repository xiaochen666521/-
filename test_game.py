"""
游戏测试脚本 - 验证游戏组件是否正常工作
"""

import sys
import os

def test_imports():
    """测试导入"""
    print("测试导入...")
    try:
        import pygame
        print("✓ Pygame 导入成功")
    except ImportError:
        print("✗ Pygame 导入失败，请运行: pip install pygame")
        return False
    
    try:
        from config import SCREEN_WIDTH, SCREEN_HEIGHT, FPS
        print("✓ 配置导入成功")
        print(f"  - 屏幕分辨率: {SCREEN_WIDTH}x{SCREEN_HEIGHT}")
        print(f"  - FPS: {FPS}")
    except ImportError as e:
        print(f"✗ 配置导入失败: {e}")
        return False
    
    return True


def test_classes():
    """测试游戏类"""
    print("\n测试游戏类...")
    try:
        from config import SCREEN_WIDTH, SCREEN_HEIGHT
        
        pygame = __import__('pygame')
        pygame.init()
        
        sys.path.insert(0, os.path.dirname(__file__))
        
        exec(open('game.py').read(), {'pygame': pygame, '__name__': '__test__'})
        print("✓ 游戏文件加载成功")
        
    except Exception as e:
        print(f"✗ 游戏类测试失败: {e}")
        return False
    
    return True


def test_config_values():
    """测试配置值"""
    print("\n测试配置值...")
    try:
        from config import (
            SCREEN_WIDTH, SCREEN_HEIGHT, FPS, TITLE,
            COLORS, PLAYER, PLATFORM, GAME
        )
        
        errors = []
        
        if SCREEN_WIDTH <= 0 or SCREEN_HEIGHT <= 0:
            errors.append("屏幕分辨率必须为正数")
        
        if FPS <= 0:
            errors.append("FPS 必须为正数")
        
        if not COLORS or not isinstance(COLORS, dict):
            errors.append("颜色配置无效")
        
        if PLAYER['gravity'] <= 0:
            errors.append("重力值必须为正数")
        
        if PLATFORM['height'] <= 0:
            errors.append("平台高度必须为正数")
        
        if errors:
            for error in errors:
                print(f"✗ {error}")
            return False
        
        print(f"✓ 配置值验证通过")
        print(f"  - 游戏标题: {TITLE}")
        print(f"  - 玩家重力: {PLAYER['gravity']}")
        print(f"  - 平台高度: {PLATFORM['height']}")
        
        return True
    except Exception as e:
        print(f"✗ 配置测试失败: {e}")
        return False


def main():
    """运行所有测试"""
    print("=" * 50)
    print("跳一跳游戏 - 测试套件")
    print("=" * 50)
    
    results = []
    
    results.append(("导入测试", test_imports()))
    results.append(("配置值测试", test_config_values()))
    
    print("\n" + "=" * 50)
    print("测试总结:")
    print("=" * 50)
    
    passed = sum(1 for _, result in results if result)
    total = len(results)
    
    for test_name, result in results:
        status = "通过" if result else "失败"
        symbol = "✓" if result else "✗"
        print(f"{symbol} {test_name}: {status}")
    
    print(f"\n总体: {passed}/{total} 测试通过")
    
    if passed == total:
        print("\n✓ 所有测试都通过了！游戏已准备就绪。")
        print("运行命令: python game.py")
        return 0
    else:
        print("\n✗ 某些测试失败。请检查上述错误。")
        return 1


if __name__ == "__main__":
    sys.exit(main())
