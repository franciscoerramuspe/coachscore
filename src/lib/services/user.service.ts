import 'server-only';
import { connect } from '@/lib/db';
import User from '@/lib/modals/user.modal';

export interface ClerkUserPayload {
  clerkId: string;
  email: string;
  photoUrl?: string;
  firstName?: string;
  lastName?: string;
}

export async function upsertUserFromClerk(payload: ClerkUserPayload) {
  await connect();

  const updateFields = {
    email: payload.email,
    photoUrl: payload.photoUrl,
    firstName: payload.firstName,
    lastName: payload.lastName,
  };

  const user = await User.findOneAndUpdate(
    { clerkId: payload.clerkId },
    {
      $set: updateFields,
      $setOnInsert: { clerkId: payload.clerkId },
    },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  return user;
}

export async function updateUserFromClerk(
  clerkId: string,
  payload: Omit<ClerkUserPayload, 'clerkId'>
) {
  await connect();

  const user = await User.findOneAndUpdate(
    { clerkId },
    {
      $set: {
        email: payload.email,
        photoUrl: payload.photoUrl,
        firstName: payload.firstName,
        lastName: payload.lastName,
      },
    },
    { new: true, runValidators: true }
  ).lean();

  return user;
}

export async function deleteUserByClerkId(clerkId: string) {
  await connect();
  await User.deleteOne({ clerkId });
}
