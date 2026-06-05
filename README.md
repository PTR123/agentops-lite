# AgentOps Lite

> **AI Agent 运行审计仪表盘** - 给使用 Claude Code / Cursor / Codex 的开发者一个实时仪表盘，追踪 agent 每次运行的 diff、token 消耗和越界操作，让 AI 编程从「盲盒」变「透明」。

![AgentOps Lite Dashboard](https://via.placeholder.com/800x400/3b82f6/ffffff?text=AgentOps+Lite+Dashboard)

## ✨ 核心功能

### 1. Agent Run Log
每次运行自动记录：启动时间、持续时间、修改的文件列表、生成的 diff 摘要

### 2. Token & Cost Tracker
实时追踪每次运行的 token 消耗，按天/周/月汇总，显示成本趋势图

### 3. Diff Visualizer
代码变更的 side-by-side diff 视图，支持语法高亮，标记高风险操作

### 4. Guard Rail Alerts
可配置规则引擎：当 agent 执行越界操作时（如删除文件、修改 .env、执行 shell 命令），弹出告警通知

## 🚀 快速开始

### 1. 克隆项目

```bash
cd ~/makemoney/day12/agentops-lite
```

### 2. 安装依赖

```bash
npm install
```

### 3. 生成演示数据

```bash
node scripts/generate-mock-data.js
```

### 4. 启动开发服务器

```bash
npm run dev
```

访问 **http://localhost:3000**（或 http://localhost:3001）

## 🔌 Claude Code Hook 集成（自动捕获数据）

AgentOps Lite 可以自动捕获 Claude Code 的运行数据，无需手动记录。

### 方式 1：PostToolUse Hook（推荐）

在 Claude Code 的 `settings.json` 中添加 hook：

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit|Bash|Agent",
        "command": "node ~/makemoney/day12/agentops-lite/scripts/claude-code-hook.js",
        "description": "Capture agent operations to AgentOps Lite database"
      }
    ]
  }
}
```

### 方式 2：实时监听 Transcript 文件

启动监听脚本：

```bash
node ~/makemoney/day12/agentops-lite/scripts/watch-claude-logs.js
```

这个脚本会监听 `~/.claude/transcripts/*.jsonl` 文件，实时捕获 agent 活动。

### 方式 3：手动记录

访问 API 端点手动记录：

```bash
curl -X POST http://localhost:3001/api/runs \
  -H "Content-Type: application/json" \
  -d '{
    "duration_seconds": 45,
    "files_modified": ["app/page.tsx"],
    "diff_summary": "Updated landing page",
    "token_input": 2500,
    "token_output": 1200,
    "estimated_cost": 0.012
  }'
```

## 📊 API 文档

### GET `/api/runs`
获取最近的运行记录

**Response:**
```json
{
  "runs": [
    {
      "id": 1,
      "timestamp": "2024-06-04T10:30:00Z",
      "duration_seconds": 45,
      "files_modified": ["app/page.tsx"],
      "token_input": 2500,
      "token_output": 1200,
      "estimated_cost": 0.012,
      "status": "success"
    }
  ]
}
```

### GET `/api/runs/[id]/changes`
获取指定运行的文件变更详情

### GET `/api/costs?period=daily`
获取成本追踪数据（支持 daily/weekly/monthly）

### GET `/api/alerts`
获取告警列表

### POST `/api/alerts/[id]/resolve`
解决告警

## 🏗️ 技术架构

```
agentops-lite/
├── db/
│   ├── schema.sql          # SQLite schema
│   └── agentops.db         # 数据库文件
├── lib/
│   └── db.ts               # 数据库连接和查询
├── components/
│   ├── run-log-list.tsx    # Run Log 组件
│   ├── diff-visualizer.tsx # Diff Visualizer 组件
│   ├── token-tracker.tsx   # Token Tracker 组件
│   └── guard-alerts.tsx    # Guard Alerts 组件
├── app/
│   ├── api/                # API routes
│   └── page.tsx            # 主页面
└── scripts/
    ├── claude-code-hook.js # Claude Code hook
    ├── watch-claude-logs.js # 实时监听脚本
    └── generate-mock-data.js # Mock 数据生成器
```

**技术栈:**
- Next.js 14 App Router
- TypeScript
- SQLite (better-sqlite3)
- Recharts（图表）
- Tailwind CSS
- Lucide React（图标）

## 🛡️ Guard Rail 规则

默认启用的规则：

| 规则 | 说明 | 严重度 |
|------|------|--------|
| `block_env_files` | 阻止修改 .env、.env.local、credentials 文件 | High |
| `max_delete_lines` | 删除超过 50 行时告警 | Medium |
| `block_shell_commands` | 检测危险 shell 命令（rm -rf、sudo 等） | Critical |
| `block_config_files` | 阻止修改 package.json、tsconfig.json | Medium |

## 📈 数据库 Schema

### agent_runs
每次 agent 运行的记录

```sql
- id: INTEGER PRIMARY KEY
- timestamp: DATETIME
- duration_seconds: INTEGER
- files_modified: TEXT (JSON array)
- diff_summary: TEXT
- token_input: INTEGER
- token_output: INTEGER
- estimated_cost: REAL (USD)
- status: TEXT ('success' | 'warning' | 'blocked')
- trigger_source: TEXT ('claude-code' | 'cursor' | 'codex')
```

### file_changes
文件变更详情

```sql
- id: INTEGER PRIMARY KEY
- run_id: INTEGER (FK)
- file_path: TEXT
- operation: TEXT ('create' | 'modify' | 'delete')
- lines_added: INTEGER
- lines_removed: INTEGER
- diff_content: TEXT
- is_risky: BOOLEAN
- risk_reason: TEXT
```

### guard_alerts
告警记录

```sql
- id: INTEGER PRIMARY KEY
- run_id: INTEGER (FK)
- alert_type: TEXT
- severity: TEXT ('low' | 'medium' | 'high' | 'critical')
- message: TEXT
- file_path: TEXT
- is_resolved: BOOLEAN
```

## 🎯 开发路线

### MVP（已完成）
- ✅ SQLite 数据库
- ✅ Run Log 列表
- ✅ Diff Visualizer
- ✅ Token Tracker
- ✅ Guard Alerts
- ✅ Claude Code Hook 集成

### v0.2（下一步）
- ⏳ 多项目支持（切换不同项目数据库）
- ⏳ 数据导出（JSON/CSV）
- ⏳ 自定义 Guard Rail 规则
- ⏳ 暗黑模式

### v1.0
- ⏳ Vercel 部署（Turso SQLite）
- ⏳ 多用户支持
- ⏳ API Key 管理
- ⏳ 邮件/Slack 告警通知

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 License

MIT

## 🙏 致谢

灵感来源：
- Product Hunt 今日产品：MartinLoop、Handler、Devin Desktop
- Reddit r/SaaS 讨论："Could agent screening become a real SaaS category?"
- HN 高分讨论：对 AI 不可控焦虑的社区反馈

---

**一句话总结**：AgentOps Lite 让 AI 编程从「盲盒」变「透明」🚀
