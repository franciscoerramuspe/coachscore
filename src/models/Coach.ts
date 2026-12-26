import mongoose from 'mongoose';

const CoachSchema = new mongoose.Schema(
  {
    coachId: { type: String, required: true, unique: true, trim: true },
    coachFirstName: { type: String, required: true, trim: true, maxlength: 60 },
    coachLastName: { type: String, required: true, trim: true, maxlength: 60 },
    schoolId: { type: String, required: true, trim: true, index: true },
    sportId: { type: String, required: true, trim: true, index: true },
    ratings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Review' }],
  },
  { timestamps: true }
);

CoachSchema.index({ coachFirstName: 1, coachLastName: 1 });
CoachSchema.index({ schoolId: 1, coachLastName: 1, coachFirstName: 1 });

export default mongoose.models.Coach || mongoose.model('Coach', CoachSchema);
