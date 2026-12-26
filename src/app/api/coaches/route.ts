import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import {
  getSchoolById,
  getSportById,
  invalidateCoachesCache,
} from '@/lib/catalog-cache';
import { createCoachSchema } from '@/lib/validation';
import { escapeRegex, parseJsonBody } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: 'You must be signed in to add a coach' },
      { status: 401 }
    );
  }

  const rl = checkRateLimit({
    namespace: 'coaches:create',
    identifier: userId,
    limit: 10,
    windowMs: 10 * 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = createCoachSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ?? 'Invalid coach details';
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const { coachFirstName, coachLastName, school, sport } = parsed.data;

  try {
    await connect();

    // Verify referenced school and sport exist (served from warm catalog cache)
    const [schoolDoc, sportDoc] = await Promise.all([
      getSchoolById(school),
      getSportById(sport),
    ]);

    if (!schoolDoc) {
      return NextResponse.json(
        { error: 'Selected school does not exist' },
        { status: 400 }
      );
    }

    if (!sportDoc) {
      return NextResponse.json(
        { error: 'Selected sport does not exist' },
        { status: 400 }
      );
    }

    // Prevent duplicate coach entry for the same school and sport
    const existingCoach = await Coach.findOne({
      schoolId: school,
      sportId: sport,
      coachFirstName: {
        $regex: `^${escapeRegex(coachFirstName)}$`,
        $options: 'i',
      },
      coachLastName: {
        $regex: `^${escapeRegex(coachLastName)}$`,
        $options: 'i',
      },
    })
      .select('coachId')
      .lean<{ coachId: string } | null>();

    if (existingCoach) {
      return NextResponse.json(
        {
          error: 'This coach is already listed for the selected school and sport',
          coachId: existingCoach.coachId,
        },
        { status: 409 }
      );
    }

    const newCoach = new Coach({
      coachId: randomUUID(),
      coachFirstName,
      coachLastName,
      schoolId: school,
      sportId: sport,
    });

    await newCoach.save();
    invalidateCoachesCache();

    return NextResponse.json({ coachId: newCoach.coachId }, { status: 201 });
  } catch (error) {
    console.error('Error adding coach:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
