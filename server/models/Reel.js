import mongoose from 'mongoose';

const reelSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    youtubeId: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    title: { type: String, default: 'YouTube Reel', trim: true, maxlength: 140 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

export default mongoose.model('Reel', reelSchema);
