import { Webhook } from 'svix';
import { headers } from 'next/headers';
import { WebhookEvent } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import {
  deleteUserByClerkId,
  updateUserFromClerk,
  upsertUserFromClerk,
} from '@/lib/services/user.service';

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024; // 256 KB

function extractPrimaryEmail(
  emailAddresses: Array<{ id: string; email_address: string }> | undefined,
  primaryEmailAddressId: string | null | undefined
): string | null {
  if (!Array.isArray(emailAddresses) || emailAddresses.length === 0) {
    return null;
  }
  const primary = primaryEmailAddressId
    ? emailAddresses.find((e) => e.id === primaryEmailAddressId)
    : undefined;
  return primary?.email_address ?? emailAddresses[0]?.email_address ?? null;
}

export async function POST(req: Request) {
  const webhookSecret = process.env.WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error('Clerk webhook secret is not configured');
    return NextResponse.json(
      { error: 'Webhook configuration error' },
      { status: 500 }
    );
  }

  const headerPayload = await headers();
  const svixId = headerPayload.get('svix-id');
  const svixTimestamp = headerPayload.get('svix-timestamp');
  const svixSignature = headerPayload.get('svix-signature');

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { error: 'Missing required Svix signature headers' },
      { status: 400 }
    );
  }

  // Verify against the exact raw payload bytes to prevent canonicalization issues
  const rawBody = await req.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_BODY_BYTES) {
    return NextResponse.json(
      { error: 'Webhook payload too large' },
      { status: 413 }
    );
  }

  const wh = new Webhook(webhookSecret);
  let evt: WebhookEvent;

  try {
    evt = wh.verify(rawBody, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as WebhookEvent;
  } catch (err) {
    console.error('Failed to verify Clerk webhook signature:', err);
    return NextResponse.json(
      { error: 'Invalid webhook signature' },
      { status: 400 }
    );
  }

  try {
    if (evt.type === 'user.created') {
      const {
        id,
        email_addresses,
        primary_email_address_id,
        image_url,
        first_name,
        last_name,
      } = evt.data;
      const email = extractPrimaryEmail(
        email_addresses,
        primary_email_address_id
      );

      if (!email) {
        return NextResponse.json(
          { error: 'User payload missing email address' },
          { status: 400 }
        );
      }

      await upsertUserFromClerk({
        clerkId: id,
        email,
        photoUrl: image_url || undefined,
        firstName: first_name || undefined,
        lastName: last_name || undefined,
      });

      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (evt.type === 'user.updated') {
      const {
        id,
        email_addresses,
        primary_email_address_id,
        image_url,
        first_name,
        last_name,
      } = evt.data;
      const email = extractPrimaryEmail(
        email_addresses,
        primary_email_address_id
      );

      if (!email) {
        return NextResponse.json(
          { error: 'User payload missing email address' },
          { status: 400 }
        );
      }

      await updateUserFromClerk(id, {
        email,
        photoUrl: image_url || undefined,
        firstName: first_name || undefined,
        lastName: last_name || undefined,
      });

      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (evt.type === 'user.deleted' && evt.data.id) {
      await deleteUserByClerkId(evt.data.id);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error('Error processing Clerk webhook event:', evt.type, error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
