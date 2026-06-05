# AgentOps Lite - Static Demo Deployment

## Deployment Notes

This is a **static demo deployment** for showcasing the AgentOps Lite MVP on Vercel.

### Key Changes

1. **Database**: SQLite replaced with static JSON data file
   - Original: `better-sqlite3` (local database)
   - Demo: `data/demo-data.json` (pre-generated mock data)

2. **API Routes**: All routes now read from static JSON
   - `/api/runs` - List recent agent runs
   - `/api/runs/[id]/changes` - Get file changes for a run
   - `/api/alerts` - List guard alerts
   - `/api/costs` - Get cost tracking data
   - `/api/alerts/[id]/resolve` - Disabled in demo mode

3. **Dependencies Removed**:
   - `better-sqlite3`
   - `@types/better-sqlite3`

### Limitations

- **No real-time updates**: Data is static and pre-generated
- **No write operations**: Alert resolution disabled
- **No agent hooks integration**: Cannot capture live agent runs

### Production Deployment

For production deployment with real-time data, consider:

1. **Turso** (recommended): Edge SQLite database for Vercel
2. **Vercel Postgres**: PostgreSQL database service
3. **Supabase**: PostgreSQL + real-time subscriptions

### Setup for Static Demo

```bash
# Generate demo data (if needed)
node scripts/generate-mock-data.js

# Export data to JSON
node -e "
const Database = require('better-sqlite3');
const db = new Database('./db/agentops.db');
const data = {
  runs: db.prepare('SELECT * FROM agent_runs ORDER BY timestamp DESC').all(),
  changes: db.prepare('SELECT * FROM file_changes').all(),
  alerts: db.prepare('SELECT * FROM guard_alerts').all(),
  costs: db.prepare('SELECT * FROM cost_tracking').all()
};
console.log(JSON.stringify(data, null, 2));
" > data/demo-data.json

# Install dependencies
npm install

# Build
npm run build

# Deploy to Vercel
vercel
```

### Vercel Deployment

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Production deployment
vercel --prod
```

### Environment Variables

No environment variables required for static demo.

---

**Live Demo**: [URL will be added after deployment]

**Original README**: See `README.md` for full project documentation.