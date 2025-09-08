const mongoose = require("mongoose");

const managerSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },
    name: String,
    locationName: String,
    email: String,
    phone: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("manager", managerSchema);
