import mongoose from 'mongoose';

const ReviewSchema = new mongoose.Schema(
  {
    reviewId: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, trim: true, index: true },
    coachId: { type: String, required: true, trim: true, index: true },
    sportKnowledgeRating: { type: Number, required: true, min: 1, max: 5 },
    managementSkillsRating: { type: Number, required: true, min: 1, max: 5 },
    likabilityRating: { type: Number, required: true, min: 1, max: 5 },
    overallRating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1200 },
    reviewerId: { type: String, required: true, trim: true, index: true },
    likes: { type: Number, default: 0, min: 0 },
    dislikes: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// Prevent race-condition duplicate reviews by the same user for the same coach
ReviewSchema.index({ coachId: 1, reviewerId: 1 }, { unique: true });
ReviewSchema.index({ coachId: 1, createdAt: -1 });
ReviewSchema.index({ reviewerId: 1, createdAt: -1 });

export default mongoose.models.Review || mongoose.model('Review', ReviewSchema);
