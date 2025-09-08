const mongoose = require("mongoose");
const { authRoles } = require("../../utils/enums");

const authSchema = new mongoose.Schema(
  {
    personId: String,
    name: String,
    email: String,
    phoneNumber: String,
    password: String,
    profileImage: { type: String, default: process.env.DEFAULT_IMG },
    isVerified: { type: Boolean, default: false },
    role: { type: String, enum: [...authRoles] },
    assistantOf: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },
    personalInfo: {
      prefix: String,
      firstName: String,
      surName: String,
      lastName: String,
      email: String,
      nationality: String,
      documentType: String,
      documentId: String,
      phone1: String,
      phone2: String,
      dob: Date,
      gender: String,
      permitNo: String,
      country: String,
      specialty: String,
      subSpecialty: String,
    },
    medicalDetails: {
      medicalCountry: String,
      medicalInstitution: String,
      medicalBranch: String,
      medicalRole: String,
      medicalFrom: Date,
      medicalTo: Date,
      medicalisPresent: { type: Boolean },
    },
    eductionDetails: {
      eductionCountry: String,
      eductionInstitution: String,
      eductionBranch: String,
      eductionRole: String,
      eductionFrom: Date,
      eductionTo: Date,
      eductionisPresent: { type: Boolean },
      document: {
        file: String,
        fileName: String,
      },
    },
    workingDaysDetails: {
      homeTimings: [
        {
          day: String,
          openTime: String,
          closeTime: String,
          price: Number,
        },
      ],
      videoCallTimings: [
        {
          day: String,
          openTime: String,
          closeTime: String,
          price: Number,
        },
      ],
    },
    locationsDetails: {
      officeName: String,
      country: String,
      city: String,
      neighborhood: String,
      street: String,
      estate: String,
      appartment: String,
      floor: String,
      door: String,
    },
    paymentDetails: [
      {
        accountName: String,
        accountNumber: String,
        type: { type: String },
        billNumber: String,
        default: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Auth", authSchema);
