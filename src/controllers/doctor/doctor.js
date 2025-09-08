const jwt = require("jsonwebtoken");
const { default: mongoose } = require("mongoose");
const moment = require("moment");
const bcrypt = require("bcrypt");
const { status, authRoles } = require("../../utils/enums");
const auth = require("../../models/auth/auth");
const {
  sendResponse,
  generateRandomPassword,
  transporter,
  paginateData,
} = require("../../utils/helper");
const appointment = require("../../models/patient/appointment");
const { docPatientValidation } = require("../../utils/validationSchema");
const docPatient = require("../../models/doctor/docPatient");
const { uploadToS3 } = require("../../utils/s3Uploader");

module.exports.doctorInfo = async (req, res) => {
  const doctorId = req.user?._id;
  const profileFile = req.files?.file?.[0];
  const medicalFile = req.files?.medical?.[0];

  const {
    firstName,
    lastName,
    surName,
    email,
    nationality,
    documentType,
    documentId,
    phone1,
    phone2,
    dob,
    permitNo,
    country,
    specialty,
    subSpecialty,
    gender,

    //medicalDetails
    medicalCountry,
    medicalInstitution,
    medicalBranch,
    medicalRole,
    medicalFrom,
    medicalTo,
    medicalisPresent,

    //eductionDetails
    eductionCountry,
    eductionInstitution,
    eductionBranch,
    eductionRole,
    eductionFrom,
    eductionTo,
    eductionisPresent,
    homeTimings,
    videoCallTimings,
  } = req.body;
  try {
    let queryDoctorId = req.user?.assistantOf || doctorId;

    const findDoctor = await auth.findById(queryDoctorId);
    if (!findDoctor) {
      return res
        .status(404)
        .send(sendResponse(false, null, "Doctor not found"));
    }
    let s3Url = await uploadToS3(
      profileFile.buffer,
      profileFile.originalname,
      "images"
    );
    let docS3Url = await uploadToS3(
      medicalFile.buffer,
      medicalFile.originalname,
      "medicalDoc"
    );
    const personalInfo = {
      firstName,
      lastName,
      surName,
      email,
      nationality,
      documentType,
      documentId,
      phone1,
      phone2,
      dob,
      permitNo,
      country,
      specialty,
      subSpecialty,
      gender,
    };
    const medicalInfo = {
      medicalCountry,
      medicalInstitution,
      medicalBranch,
      medicalRole,
      medicalFrom,
      medicalTo,
      medicalisPresent,
    };
    const eductionInfo = {
      eductionCountry,
      eductionInstitution,
      eductionBranch,
      eductionRole,
      eductionFrom,
      eductionTo,
      eductionisPresent,
      document: {
        file: docS3Url,
        fileName: medicaolFile.originalname,
      },
    };
    let workingDaysDetails;
    if (homeTimings && videoCallTimings) {
      const parsedHomeTimings = JSON.parse(homeTimings);
      const parsedVideoCallTimings = JSON.parse(videoCallTimings);
      workingDaysDetails = {
        homeTimings: parsedHomeTimings,
        videoCallTimings: parsedVideoCallTimings,
      };
    }

    findDoctor.profileImage = s3Url;
    findDoctor.personalInfo = personalInfo;
    findDoctor.medicalDetails = medicalInfo;
    findDoctor.eductionDetails = eductionInfo;
    findDoctor.workingDaysDetails = workingDaysDetails;
    await findDoctor.save();
    const token = jwt.sign(
      {
        _id: findDoctor._id,
        role: findDoctor.role,
        assistantOf: findDoctor?.assistantOf,
      },
      process.env.JWT_SECRET
    );

    res
      .status(200)
      .send(sendResponse(true, { findDoctor, token }, "Doctor info updated"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.doctorProfileUpdate = async (req, res) => {
  const doctorId = req.user?._id;
  const updates = req.body;
  const file = req.file;

  try {
    let queryDoctorId =   doctorId;

    const find = await auth.findById(queryDoctorId, "profileImage");
    if (typeof updates.paymentDetails === "string") {
      try {
        updates.paymentDetails = JSON.parse(updates.paymentDetails);
      } catch (err) {
        console.error("Failed to parse paymentDetails:", err.message);
        return res
          .status(400)
          .send(sendResponse(false, null, "Invalid paymentDetails JSON"));
      }
    }
    let s3Url = find?.profileImage;
    if (file) {
      s3Url = await uploadToS3(file.buffer, file.originalname, "images");
    }
    updates.profileImage = s3Url;
    const updatedDoctor = await auth.findByIdAndUpdate(
      queryDoctorId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    res
      .status(200)
      .send(sendResponse(true, updatedDoctor, "Profile updated successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.dashboardData = async (req, res) => {
  const doctorId = req.user?._id;

  const startOfWeek = moment().startOf("week").toDate();
  const endOfWeek = moment().endOf("week").toDate();
  const startOfMonth = moment().startOf("month").toDate();
  const endOfMonth = moment().endOf("month").toDate();
  const now = new Date();

  try {
    let query = {
      doctor: new mongoose.Types.ObjectId(doctorId),
    };
    if (req.user?.assistantOf && req.user?.assistantOf !== "") {
      query = { doctor: new mongoose.Types.ObjectId(req.user?.assistantOf) };
    }
    const result = await appointment.aggregate([
      {
        $match: query,
      },
      {
        $facet: {
          totalAppointments: [{ $count: "count" }],

          upcomingWeekCount: [
            {
              $match: {
                date: { $gte: startOfWeek, $lte: endOfWeek },
                status: status[0],
              },
            },
            { $count: "count" },
          ],

          missedAppointments: [
            {
              $match: {
                date: { $lt: now },
                status: status[0],
              },
            },
            { $count: "count" },
          ],

          upcomingAppointments: [
            {
              $match: {
                date: { $gte: now },
              },
            },
            {
              $lookup: {
                from: "auths", // adjust collection name if needed
                localField: "patient",
                foreignField: "_id",
                as: "patientData",
              },
            },
            { $unwind: "$patientData" },
            {
              $project: {
                _id: 0,
                patientName: 1,
                patientName: 1,
                profileImage: "$patientData.profileImage",
                date: 1,
                time: 1,
              },
            },
            { $sort: { date: 1 } },
            { $limit: 10 },
          ],

          weeklyPayment: [
            {
              $match: {
                "paymentDetails.finalAmount": { $exists: true },
                date: { $gte: startOfWeek, $lte: endOfWeek },
                status: status[1],
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: { $toInt: "$paymentDetails.finalAmount" } },
              },
            },
          ],

          monthlyPayment: [
            {
              $match: {
                "paymentDetails.finalAmount": { $exists: true },
                date: { $gte: startOfMonth, $lte: endOfMonth },
                status: status[1],
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: { $toInt: "$paymentDetails.finalAmount" } },
              },
            },
          ],
        },
      },
    ]);

    const data = {
      totalAppointments: result[0].totalAppointments[0]?.count || 0,
      upcomingWeekCount: result[0].upcomingWeekCount[0]?.count || 0,
      missedAppointments: result[0].missedAppointments[0]?.count || 0,
      upcomingAppointments: result[0].upcomingAppointments || [],
      weeklyPayment: result[0].weeklyPayment[0]?.total || 0,
      monthlyPayment: result[0].monthlyPayment[0]?.total || 0,
    };

    res.status(200).send({ success: true, data });
  } catch (error) {
    console.log(error);
    res.status(500).send({ success: false, message: error?.message });
  }
};

module.exports.doctorDetail = async (req, res) => {
  const doctorId = req.user?._id;

  try {
    const doctor = await auth.findById(doctorId);

    res.send(sendResponse(true, doctor, "Doctor details fetched successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.addAssistant = async (req, res) => {
  const doctorId = req?.user?._id;
  const { email } = req.body;
  const password = await generateRandomPassword();
  try {
    const doctor = await auth
      .findById(doctorId)
      .select("personalInfo.firstName personalInfo.lastName");
    const isExist = await auth.findOne({
      email: { $regex: new RegExp(email, "i") },
    });
    if (isExist) {
      return res
        .status(400)
        .send(sendResponse(false, null, "Assistant Already Exist"));
    }
    const hashPass = await bcrypt.hash(password, 10);
    await auth.create({
      email,
      password: hashPass,
      role: authRoles[4],
      assistantOf: doctorId,
    });
    const doctorName = `${doctor?.personalInfo.firstName} ${doctor?.personalInfo.lastName}`;
    const mailOptions = {
      from: process.env.SMTP_EMAIL,
      to: email, // doctor will provide this
      subject: "Your Account Credentials and Login Link",
      text: `Hello,
    
    You have been granted access to the system by Dr. ${doctorName}.
    
    Here are your login credentials:
    
    Email: ${email}
    Password: ${password}
    
    Please use the following link to log in:
    ${process.env.CLIENT_URL}
    
    If you did not expect this email, please ignore it.
    
    Best regards,  
    The Team`,
    };

    transporter.sendMail(mailOptions, async (error, info) => {
      if (error) {
        return res.status(500).send(sendResponse(false, null, error));
      }
      return res
        .status(200)
        .send(sendResponse(true, null, "Email sent successfully"));
    });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.calendarApp = async (req, res) => {
  const doctorId = req.user?._id;
  const { month } = req.query;

  try {
    const queryDoctorId = req.user?.assistantOf || doctorId;

    // Normalize month input
    const normalizedMonth =
      month.charAt(0).toUpperCase() + month.slice(1).toLowerCase();

    const testDate = new Date(`${normalizedMonth} 1, 2025`);
    if (isNaN(testDate.getTime())) {
      return res
        .status(400)
        .send(sendResponse(false, null, "Invalid month name provided"));
    }

    const monthIndex = testDate.getMonth();
    const currentYear = new Date().getFullYear();

    const startOfMonth = new Date(currentYear, monthIndex, 1);
    const endOfMonth = new Date(currentYear, monthIndex + 1, 0, 23, 59, 59);

    const results = await appointment.aggregate([
      {
        $match: {
          doctor: new mongoose.Types.ObjectId(queryDoctorId),
          status: status[0],
          date: { $gte: startOfMonth, $lte: endOfMonth },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$date" },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    // Format results into object: { "2025-04-14": count, ... }
    const pendingCounts = {};
    results.forEach((r) => {
      pendingCounts[r._id] = r.count;
    });

    res.send(
      sendResponse(true, {
        month: normalizedMonth,
        year: currentYear,
        pendingCounts,
      })
    );
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.myAppointmentByDate = async (req, res) => {
  const doctorId = req.user?._id;
  const { date } = req.params;
  try {
    let queryDoctorId = req.user?.assistantOf || doctorId;
    let query = {
      doctor: new mongoose.Types.ObjectId(queryDoctorId),
      date,
    };

    const find = await appointment
      .find(query)
      .select("patientName patientEmail date time paymentDetails.finalAmount");

    res.send(sendResponse(true, find));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.myAppointment = async (req, res) => {
  const doctorId = req.user?._id;
  const {
    page = 1,
    limit = 10,
    monthFil,
    search,
    status = "Upcoming",
  } = req.query;
  try {
    let queryDoctorId = req.user?.assistantOf || doctorId;
    let query = {
      doctor: new mongoose.Types.ObjectId(queryDoctorId),
    };
    if (monthFil) {
      // Parse the monthFil value into a number (e.g., "January" becomes 1)
      const monthIndex = new Date(Date.parse(monthFil + " 1, 2020")).getMonth();

      // Add a filter for the month
      query.date = {
        $gte: new Date(new Date().getFullYear(), monthIndex, 1), // Start of the selected month
        $lt: new Date(new Date().getFullYear(), monthIndex + 1, 1), // Start of the next month
      };
    }
    if (search) {
      const regex = { $regex: new RegExp(search, "i") }; // Case-insensitive regex search
      query["$or"] = [
        { patientName: regex }, // Search by patientName
        { appointmentNum: regex }, // Search by appointmentNum
      ];
    }
    if (status === "Upcoming") {
      query["$and"] = [
        { status: "PENDING" },
        { date: { $gte: new Date().toISOString() } }, // Ensuring UTC format comparison
      ];
    } else if (status) {
      const regex = { $regex: new RegExp(status, "i") }; // Case-insensitive regex search
      query.status = regex;
    }

    const myAppointment = await paginateData(
      appointment,
      page,
      limit,
      query,
      "appointmentNum date time createdAt patientName appointmentType"
    );

    res.send(myAppointment);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.appointmentById = async (req, res) => {
  const { id } = req.params;
  try {
    const findAppointment = await appointment
      .findById(id)
      .populate("patient", "profileImage")
      .populate("doctor", "personalInfo.firstName personalInfo.lastName");

    res.send(sendResponse(true, findAppointment));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.myPatient = async (req, res) => {
  const doctorId = req.user?._id;
  const { page = 1, limit = 10, monthFil, search } = req.query;

  try {
    let queryDoctorId = req.user?.assistantOf || doctorId;

    const matchStage = {
      doctor: new mongoose.Types.ObjectId(queryDoctorId),
      status: status[1], // default: COMPLETED
    };

    // Optional search on patient name
    if (search) {
      matchStage.patientName = { $regex: search, $options: "i" };
    }

    if (monthFil && monthFil !== "") {
      // Parse the monthFil value into a number (e.g., "January" becomes 1)
      const monthIndex = new Date(Date.parse(monthFil + " 1, 2020")).getMonth();

      // Add a filter for the month
      matchStage.date = {
        $gte: new Date(new Date().getFullYear(), monthIndex, 1), // Start of the selected month
        $lt: new Date(new Date().getFullYear(), monthIndex + 1, 1), // Start of the next month
      };
    }

    const aggregatePipeline = [
      { $match: matchStage },

      {
        $sort: { createdAt: -1 }, // Sort so latest comes first
      },
      // {
      //   $group: {
      //     _id: "$patient",
      //     doc: { $first: "$$ROOT" }, // Get latest doc per patient
      //   },
      // },
      // {
      //   $replaceRoot: { newRoot: "$doc" },
      // },
      {
        $project: {
          _id: 1,
          patientName: 1,
          date: 1,
          time: 1,
          appointmentType: 1,
          createdAt: 1,
          appointmentNum: 1,
        },
      },

      {
        $sort: { createdAt: -1 }, // Sort again for pagination order
      },
      {
        $facet: {
          data: [{ $skip: (page - 1) * limit }, { $limit: parseInt(limit) }],
          totalItems: [{ $count: "count" }],
        },
      },
    ];

    const result = await appointment.aggregate(aggregatePipeline);
    const data = result[0]?.data || [];
    const totalItems = result[0]?.totalItems[0]?.count || 0;
    const totalPages = Math.ceil(totalItems / limit) || 1;

    res.status(200).send({
      status: true,
      data,
      currentPage: parseInt(page),
      totalPages,
      totalItems,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.patientById = async (req, res) => {
  const { id } = req.params;
  try {
    const findPat = await appointment
      .findById(
        id,
        "patientName patientEmail patientGender patientAge instructions  date doctorQuickLinks"
      )
      .populate("patient", "profileImage personId");
    const patient = findPat?.patient;
    const currentDate = new Date();
    const completeAppoint = await appointment.countDocuments({
      patient,
      status: status[1],
    });
    const missedAppoint = await appointment.countDocuments({
      patient,
      status: status[0],
      date: { $lt: currentDate },
    });
    const allAppoint = await appointment
      .find(
        {
          patient,
          status: status[1],
        },
        "appointmentNum appointmentType date time paymentDetails"
      )
      .limit(10)
      .sort({ createdAt: -1 });

    return res.send({
      status: true,
      patient: findPat,
      completeAppoint,
      missedAppoint,
      allAppoint,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.addInstruction = async (req, res) => {
  const { notes, isPrivate, appointmentId } = req.body;

  try {
    const find = await appointment.findById(appointmentId, "doctorQuickLinks");
    find.doctorQuickLinks.push({
      date: new Date(),
      isPrivate,
      nurseInstructions: notes,
    });
    await find.save();
    res.status(200).send(sendResponse(true, null, "Added successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.actionAppointment = async (req, res) => {
  const { id, action } = req.body;
  try {
    const find = await appointment.findById(id, "status appointmentStartAt");
    let message = "";
    if (action === "start") {
      find.appointmentStartAt = new Date();
      message = "Appointment Successfully Started";
    } else if (action === "cancel") {
      find.status = status[2];
      message = "Appointment Successfully Cancel";
    } else if (action === "end") {
      find.status = status[1];
      message = "Appointment Successfully Completed";
    }
    await find.save();

    res.status(200).send({
      id,
      action,
      message,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.payments = async (req, res) => {
  const doctorId = req.user?._id;
  const { page = 1, limit = 10 } = req.query;
  try {
    let queryDoctorId = req.user?.assistantOf || doctorId;

    const query = {
      doctor: new mongoose.Types.ObjectId(queryDoctorId),
    };

    const result = await paginateData(
      appointment,
      page,
      limit,
      query,
      "paymentDetails appointmentNum createdAt"
    );

    return res.send(result);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.doctorPatients = async (req, res) => {
  const doctorId = req.user?._id;
  try {
    let queryDoctorId = req.user?.assistantOf || doctorId;
    await docPatientValidation.validateAsync(req.body);
    const createPatient = new docPatient({
      doctor: queryDoctorId,
      ...req.body,
    });
    await createPatient.save();

    res.status(200).send(sendResponse(true, createPatient));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.getDoctorPatients = async (req, res) => {
  const doctorId = req.user?._id;
  const { page = 1, limit = 10, search } = req.query;

  try {
    let queryDoctorId = req.user?.assistantOf || doctorId;
    const countQuery = { doctor: new mongoose.Types.ObjectId(queryDoctorId) };
    const query = { ...countQuery };
    if (search) {
      query.name = { $regex: new RegExp(search, "i") };
    }
    const currentDate = new Date();
    const lastWeekDate = new Date();
    lastWeekDate.setDate(currentDate.getDate() - 7);

    const newPatQuery = {
      ...countQuery,
      createdAt: {
        $gte: lastWeekDate,
        $lte: currentDate,
      },
    };
    const totalPat = await docPatient.countDocuments(countQuery);
    const newPat = await docPatient.countDocuments(newPatQuery);
    const result = await paginateData(docPatient, page, limit, query);

    res.send({ totalPat, newPat, result });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.deleteDoctorPatient = async (req, res) => {
  const { id } = req.params;
  try {
    const deletePat = await docPatient.findByIdAndDelete(id);

    res.send(sendResponse(true, null, "Deleted Successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
