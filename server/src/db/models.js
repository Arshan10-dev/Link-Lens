import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    passwordHash: { type: String, required: true },
    labProgress: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

const investigationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['url', 'email', 'domain'], required: true },
    target: { type: String, required: true, maxlength: 2100 },
    host: { type: String, default: null },
    score: { type: Number, required: true },
    level: { type: String, enum: ['low', 'moderate', 'high', 'critical'], required: true },
    reviewStatus: { type: String, enum: ['unreviewed', 'reviewed', 'escalated', 'dismissed'], default: 'unreviewed' },
    notes: { type: String, default: '', maxlength: 4000 },
    result: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);
investigationSchema.index({ userId: 1, createdAt: -1 });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export const Investigation = mongoose.models.Investigation || mongoose.model('Investigation', investigationSchema);
