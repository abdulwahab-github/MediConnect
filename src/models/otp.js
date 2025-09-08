const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
  {
    user:{type: mongoose.Schema.Types.ObjectId, ref: "Auth"},
    code: {
      type: Number,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 5 * 60 * 1000), // 5 minutes from current time
    },
  },
  {
    timestamps: true,
  }
);
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 }); // 86400 seconds = 1 day

module.exports = mongoose.model("Otp", otpSchema);

 
