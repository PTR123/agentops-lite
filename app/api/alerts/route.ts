import { NextResponse } from 'next/server';
import { getAllAlerts } from '@/lib/db';

export async function GET() {
  try {
    const alerts = getAllAlerts(50);
    return NextResponse.json({ alerts });
  } catch (error) {
    console.error('Failed to fetch alerts:', error);
    return NextResponse.json({ error: 'Failed to fetch alerts' }, { status: 500 });
  }
}