const mongoose = require("mongoose");
const {
  appointmentTypes,
  payMethodTypes,
  status,
} = require("../../utils/enums");
const appointmentSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },
    appointmentNum: String,
    patientName: String,
    patientEmail: String,
    patientGender: String,
    patientAge: String,
    patientPhoneNum: String,
    date: Date,
    time: String,
    disease: String,
    doctorType: String,
    reports: Array,
    instructions: String,
    doctorQuickLinks: [
      {
        date: { type: Date, required: true },
        nurseInstructions: { type: String, required: true },
        isPrivate: { type: Boolean },
        _id: false, // prevents Mongoose from creating an _id for each subdocument
      },
    ],

    appointmentType: {
      type: String,
      enum: [...appointmentTypes],
    },
    paymentDetails: {
      totalAmount: Number,
      finalAmount: Number,
      payMethod: {
        type: String,
        enum: [...payMethodTypes],
      },
      cardNumber: Number,
      cardHolder: String,
      cvv: Number,
      transectionId: String,
    },
    status: {
      type: String,
      enum: [...status],
      default: status[0],
    },
    zoomMeetingId: {
      type: String,
      default: null,
    },
    zoomMeetingPassword: {
      type: String,
      default: null,
    },
    appointmentStartAt: Date,
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("appointment", appointmentSchema);
