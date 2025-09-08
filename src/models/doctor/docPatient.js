const mongoose = require("mongoose");

const docPatientSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },

    name: String,
    dob: String,
    age: Number,
    gender: String,
    phone: String,
    email: String,
    disclaimer: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("docPatient", docPatientSchema);
