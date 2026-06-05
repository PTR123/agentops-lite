import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const alertId = parseInt(id, 10);
    const stmt = getDb().prepare(`
      UPDATE guard_alerts
      SET is_resolved = TRUE
      WHERE id = ?
    `);
    stmt.run(alertId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to resolve alert:', error);
    return NextResponse.json({ error: 'Failed to resolve alert' }, { status: 500 });
  }
}