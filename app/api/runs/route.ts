import { NextResponse } from 'next/server';
import { getRecentRuns } from '@/lib/db';

export async function GET() {
  try {
    const runs = getRecentRuns(20);
    return NextResponse.json({ runs });
  } catch (error) {
    console.error('Failed to fetch runs:', error);
    return NextResponse.json({ error: 'Failed to fetch runs' }, { status: 500 });
  }
}