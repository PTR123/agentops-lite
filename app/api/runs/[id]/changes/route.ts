import { NextResponse } from 'next/server';
import { getFileChangesByRunId, getRunById } from '@/lib/db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const runId = parseInt(id, 10);
    const changes = getFileChangesByRunId(runId);
    const run = getRunById(runId);

    return NextResponse.json({ changes, run });
  } catch (error) {
    console.error('Failed to fetch changes:', error);
    return NextResponse.json({ error: 'Failed to fetch changes' }, { status: 500 });
  }
}