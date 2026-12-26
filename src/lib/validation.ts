import { z } from 'zod';

const SAFE_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;
const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' .-]{0,59}$/;
const SPORT_NAME_REGEX = /^[A-Za-z0-9&'()., / -]{2,60}$/;

export const idParamSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required')
  .max(128, 'Identifier is too long')
  .regex(SAFE_ID_REGEX, 'Invalid identifier format');

export const searchQuerySchema = z
  .string()
  .trim()
  .min(1, 'Search query is required')
  .max(100, 'Search query is too long');

export const ratingValueSchema = z
  .number({ invalid_type_error: 'Rating must be a number' })
  .int('Rating must be a whole number between 1 and 5')
  .min(1, 'Rating must be at least 1')
  .max(5, 'Rating must be at most 5');

export const reviewCommentSchema = z
  .string({ invalid_type_error: 'Comment must be text' })
  .trim()
  .min(1, 'Please provide a comment for your review')
  .max(1200, 'Comment must be 1200 characters or fewer');

export const createReviewSchema = z.object({
  coachId: idParamSchema,
  sportKnowledgeRating: ratingValueSchema,
  managementSkillsRating: ratingValueSchema,
  likabilityRating: ratingValueSchema,
  comment: reviewCommentSchema,
});

export const updateReviewSchema = z.object({
  sportKnowledgeRating: ratingValueSchema,
  managementSkillsRating: ratingValueSchema,
  likabilityRating: ratingValueSchema,
  comment: reviewCommentSchema,
});

export const voteSchema = z.object({
  action: z.enum(['like', 'dislike'], {
    errorMap: () => ({ message: 'Vote action must be "like" or "dislike"' }),
  }),
});

export const createCoachSchema = z.object({
  coachFirstName: z
    .string()
    .trim()
    .min(1, 'First name is required')
    .max(60, 'First name is too long')
    .regex(NAME_REGEX, 'First name contains invalid characters'),
  coachLastName: z
    .string()
    .trim()
    .min(1, 'Last name is required')
    .max(60, 'Last name is too long')
    .regex(NAME_REGEX, 'Last name contains invalid characters'),
  school: idParamSchema,
  sport: idParamSchema,
});

export const createSportSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Sport name must be at least 2 characters')
    .max(60, 'Sport name is too long')
    .regex(SPORT_NAME_REGEX, 'Sport name contains invalid characters'),
});
