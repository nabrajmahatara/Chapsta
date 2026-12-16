import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-z0-9_.]+$/,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    displayName: {
      type: String,
      trim: true,
      maxlength: 40,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    coverUrl: {
      type: String,
      default: '',
    },
    coverText: {
      type: String,
      maxlength: 80,
      default: '',
    },
    usernameFont: {
      type: String,
      enum: [
        'default',
        'serif',
        'mono',
        'cursive',
        'cyber',
        'bubble',
        'syne',
        'handwriting',
        'royal',
        'grotesk',
      ],
      default: 'default',
    },
    appTheme: {
      type: String,
      enum: [
        'midnight',
        'neon',
        'aurora',
        'rose',
        'ocean',
        'sunset',
        'lavender',
        'forest',
        'obsidian',
        'light',
      ],
      default: 'midnight',
    },
    avatarDecoration: {
      type: String,
      default: 'none',
    },
    profileEffect: {
      type: String,
      default: 'none',
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    bio: {
      type: String,
      maxlength: 160,
      default: '',
    },
    isPrivate: {
      type: Boolean,
      default: true,
    },
    hideFollowLists: {
      type: Boolean,
      default: false,
    },
    fakeFollowers: {
      type: Number,
      default: 0,
      min: 0,
    },
    fakeFollowing: {
      type: Number,
      default: 0,
      min: 0,
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    resetTokenHash: {
      type: String,
      default: '',
    },
    resetTokenExpiresAt: {
      type: Date,
      default: null,
    },
    resetResendCount: {
      type: Number,
      default: 0,
    },
    resetResendWindowStart: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    username: this.username,
    email: this.email,
    displayName: this.displayName || this.username,
    avatarUrl: this.avatarUrl,
    coverUrl: this.coverUrl,
    coverText: this.coverText,
    usernameFont: this.usernameFont,
    appTheme: this.appTheme,
    avatarDecoration: this.avatarDecoration || 'none',
    profileEffect: this.profileEffect || 'none',
    role: this.role,
    isVerified: this.isVerified,
    blockedUsers: (this.blockedUsers || []).map((id) => id.toString()),
    bio: this.bio,
    isPrivate: this.isPrivate,
    hideFollowLists: Boolean(this.hideFollowLists),
    fakeFollowers: this.fakeFollowers || 0,
    fakeFollowing: this.fakeFollowing || 0,
    isOnline: this.isOnline,
    lastSeen: this.lastSeen,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);
