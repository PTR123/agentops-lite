import { NextResponse } from 'next/server';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Static deployment mode - resolve operations disabled
  return NextResponse.json({
    error: 'Alert resolution disabled in static demo mode',
    message: 'This is a static demo deployment. Alert resolution is not available.'
  }, { status: 503 });
}