import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET() {
  try {
    const stmt = getDb().prepare(`
      SELECT * FROM guard_alerts
      ORDER BY is_resolved ASC, severity DESC, created_at DESC
      LIMIT 50
    `);
    const alerts = stmt.all();
    return NextResponse.json({ alerts });
  } catch (error) {
    console.error('Failed to fetch alerts:', error);
    return NextResponse.json({ error: 'Failed to fetch alerts' }, { status: 500 });
  }
}