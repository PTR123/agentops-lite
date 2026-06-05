import { NextResponse } from 'next/server';
import { getCostTracking } from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || 'daily';

  try {
    const data = getCostTracking(period as 'daily' | 'weekly' | 'monthly');
    return NextResponse.json({ data });
  } catch (error) {
    console.error('Failed to fetch cost data:', error);
    return NextResponse.json({ error: 'Failed to fetch cost data' }, { status: 500 });
  }
}