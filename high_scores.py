"""
高分管理系统
"""

import json
import os
from datetime import datetime
from pathlib import Path


class HighScoreManager:
    def __init__(self, filename='high_scores.json', max_records=10):
        self.filename = filename
        self.max_records = max_records
        self.scores = self.load_scores()

    def load_scores(self):
        """从文件加载高分记录"""
        if os.path.exists(self.filename):
            try:
                with open(self.filename, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    return data.get('scores', [])
            except (json.JSONDecodeError, IOError):
                return []
        return []

    def save_scores(self):
        """保存高分记录到文件"""
        try:
            data = {
                'scores': self.scores,
                'last_updated': datetime.now().isoformat()
            }
            with open(self.filename, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            return True
        except IOError:
            return False

    def add_score(self, score, player_name='Player'):
        """添加一条高分记录"""
        record = {
            'score': score,
            'player': player_name,
            'date': datetime.now().isoformat(),
            'timestamp': datetime.now().timestamp()
        }
        
        self.scores.append(record)
        self.scores.sort(key=lambda x: x['score'], reverse=True)
        self.scores = self.scores[:self.max_records]
        
        self.save_scores()
        return self.get_rank(score)

    def get_rank(self, score):
        """获取分数的排名"""
        for i, record in enumerate(self.scores):
            if record['score'] <= score:
                return i + 1
        return len(self.scores) + 1

    def is_high_score(self, score):
        """检查是否是高分"""
        if len(self.scores) < self.max_records:
            return True
        return score > self.scores[-1]['score']

    def get_top_scores(self, limit=None):
        """获取前N条高分记录"""
        limit = limit or self.max_records
        return self.scores[:limit]

    def get_personal_best(self, player_name):
        """获取玩家的个人最佳成绩"""
        player_scores = [r for r in self.scores if r['player'] == player_name]
        if player_scores:
            return max(player_scores, key=lambda x: x['score'])
        return None

    def clear_scores(self):
        """清除所有记录"""
        self.scores = []
        self.save_scores()

    def __str__(self):
        """字符串表示"""
        lines = ["高分排行榜:"]
        for i, record in enumerate(self.get_top_scores(), 1):
            lines.append(f"{i}. {record['player']}: {record['score']} 分")
        return '\n'.join(lines)


def format_scores_for_display(scores, max_display=5):
    """格式化高分用于显示"""
    lines = []
    for i, record in enumerate(scores[:max_display], 1):
        lines.append(f"{i}. {record['player']}: {record['score']}")
    return lines


if __name__ == "__main__":
    manager = HighScoreManager()
    
    manager.add_score(150, "Alice")
    manager.add_score(120, "Bob")
    manager.add_score(180, "Charlie")
    
    print(manager)
    print(f"\n180 是否是高分? {manager.is_high_score(180)}")
    print(f"175 的排名: {manager.get_rank(175)}")
    print(f"Alice 的个人最佳: {manager.get_personal_best('Alice')}")
