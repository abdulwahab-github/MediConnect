const mongoose = require("mongoose");

const locationSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },
    name: String,
    manager: Number,
    patient: Number,
    email: String,
    phone: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("location", locationSchema);
