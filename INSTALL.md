# 安装和使用指南

## 快速开始

### 1. 克隆或下载项目

### 2. 安装依赖

```bash
pip install -r requirements.txt
```

### 3. 运行游戏

```bash
python game.py
```

## 系统要求

- Python 3.7 或更高版本
- pip 包管理器

## 支持的操作系统

- Windows 7/8/10/11
- macOS 10.12+
- Linux (Ubuntu 16.04+, 以及其他发行版)

## 故障排除

### 无法启动游戏

如果出现 `ModuleNotFoundError: No module named 'pygame'` 错误：

```bash
pip install --upgrade pygame
```

### 游戏运行缓慢

- 关闭其他应用程序以释放系统资源
- 检查您的显卡驱动程序是否已更新
- 在 config.py 中降低 FPS 值（从 60 降低到 30）

### 在 macOS 上的问题

如果在 macOS 上遇到问题，请尝试：

```bash
pip install pygame --no-binary pygame
```

## 自定义游戏

您可以编辑 `config.py` 文件来自定义游戏参数：

- **SCREEN_WIDTH / SCREEN_HEIGHT**：游戏窗口大小
- **FPS**：游戏帧率
- **PLAYER**：玩家属性（速度、重力等）
- **PLATFORM**：平台属性（大小、间距等）
- **GAME**：游戏参数（摄像头偏移等）

例如，要增加游戏难度，可以减小平台尺寸或增加平台间距。

## 性能优化建议

1. 在高分辨率显示器上，考虑增加游戏窗口大小
2. 调整 FPS 设置以平衡性能和视觉流畅度
3. 在低端设备上，可以减少特殊平台的出现率

## 获取帮助

如有问题，请检查以下内容：

1. Python 版本是否为 3.7 或更高
2. Pygame 是否已正确安装
3. 是否有足够的磁盘空间
4. 是否有其他应用程序占用大量系统资源
