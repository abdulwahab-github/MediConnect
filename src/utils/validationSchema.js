const Joi = require("joi");
const { authRoles, appointmentTypes, payMethodTypes } = require("./enums");

module.exports.registerValidation = Joi.object({
  email: Joi.string().email(),
  phoneNumber: Joi.string(),
  password: Joi.string().length(8).required(),
  role: Joi.string().valid(authRoles[1], authRoles[3]).required(),
});
module.exports.appointmentValidation = Joi.object({
  doctor: Joi.string().required(),
  patientName: Joi.string().required(),
  patientEmail: Joi.string().email().required(),
  patientGender: Joi.string().required(),
  patientAge: Joi.string().required(),
  patientPhoneNum: Joi.string().required(),
  date: Joi.date().required(),
  time: Joi.string().required(),
  doctorType: Joi.string().required(),
  disease: Joi.string().required(),
  appointmentType: Joi.string()
  .valid(...appointmentTypes)
  .required(),
  instructions: Joi.string().required(),
  paymentDetails: Joi.object({
    totalAmount: Joi.string().required(),
    finalAmount: Joi.string().required(),
    payMethod: Joi.string()
      .valid(payMethodTypes[0], payMethodTypes[1], payMethodTypes[2])
      .required(),
    cardNumber: Joi.number().required(),
    cardHolder: Joi.string().required(),
    cvv: Joi.number().integer().required(),
  }).required(),
});
module.exports.docPatientValidation = Joi.object({
  name: Joi.string().required(),
  dob: Joi.date().required(),
  age: Joi.number().required(),
  gender: Joi.string().required(),
  phone: Joi.string().required(),
  email: Joi.string().email().required(),
  disclaimer: Joi.string().required(),
});
