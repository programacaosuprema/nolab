import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    nickname: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
    },

    passwordHash: {
      type: String,
      select: false,
      required: function () {
        return this.role === "ADMIN";
      },
    },

    authCode: {
      type: String,
    },

    authCodeExpiresAt: {
      type: Date,
    },

    guest: {
      type: Boolean,
      default: false,
    },

    onboardingDone: {
      type: Boolean,
      default: false,
      index: true,
    },

    role: {
      type: String,
      enum: ["ADMIN", "REGULAR_USER"],
      default: "REGULAR_USER",
      required: true,
    },
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);