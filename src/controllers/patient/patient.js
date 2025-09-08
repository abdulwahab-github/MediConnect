const moment = require("moment");
const appointment = require("../../models/patient/appointment");
const { sendResponse } = require("../../utils/helper");
const { appointmentValidation } = require("../../utils/validationSchema");
const auth = require("../../models/auth/auth");
const { status } = require("../../utils/enums");
const { default: mongoose } = require("mongoose");
const { uploadToS3 } = require("../../utils/s3Uploader");

module.exports.dashboardData = async (req, res) => {
  const patientId = req.user._id;
  const { limit } = req.query;
  try {
    const findLastestDetail = await appointment
      .findOne(
        { patient: patientId, status: status[1] },
        "patientName patientAge patientGender"
      )
      .populate(
        "doctor",
        "personalInfo.firstName personalInfo.lastName  specialty"
      )
      .sort({ createdAt: -1 });

    const limitCond = limit !== "all" ? parseInt(limit) : null;
    let reports = await appointment
      .find({ patient: patientId, status: status[1] }, "reports date")
      .limit(limitCond)

      .sort({ createdAt: -1 });

    reports = reports?.flatMap((appointment) =>
      (appointment.reports || [])?.map((report) => ({
        report: report, // Each report in the array
        date: appointment?.date, // Date from the current appointment
      }))
    );

    return res
      .status(200)
      .send(
        sendResponse(
          true,
          { detail: findLastestDetail, reports },
          "SuccessFully fetched dashboard data"
        )
      );
  } catch (error) {
    return res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.doctorList = async (req, res) => {
  const {
    doctorType,
    date,
    time,
    appointmentType,
    page = 1,
    limit = 10,
    search,
    type,
    doctorId,
  } = req.query;

  try {
    const requestedDay = new Date(date).toLocaleString("en-us", {
      weekday: "long",
    }); // "Tuesday"
    const skip = (page - 1) * parseInt(limit);

    if (!type && type !== "all") {
      let query = {
        role: "DOCTOR",
      };
      if (doctorType) {
        query["personalInfo.specialty"] = {
          $regex: new RegExp(doctorType, "i"),
        };
      }
      if (search) {
        query["$or"] = [
          { "personalInfo.firstName": { $regex: new RegExp(search, "i") } },
          { "personalInfo.lastName": { $regex: new RegExp(search, "i") } },
        ];
      }
      if (doctorId) {
        query._id = new mongoose.Types.ObjectId(doctorId);
      }

      let availabilityPath = "";
      if (appointmentType === "ONSITE") {
        availabilityPath = "workingDaysDetails.homeTimings";
      } else if (appointmentType === "ONLINE") {
        availabilityPath = "workingDaysDetails.videoCallTimings";
      } else {
        return res.status(400).send({
          status: false,
          message: "Invalid appointment type. Choose ONSITE or ONLINE.",
        });
      }

      // Aggregation Pipeline
      const result = await auth.aggregate([
        // Step 1: Match doctors based on doctorType and their availability
        {
          $match: query,
        },

        // Step 2: Unwind the availability array for detailed filtering
        { $unwind: `$${availabilityPath}` },

        // Step 3: Filter doctors based on the requested day and time
        {
          $match: {
            [`${availabilityPath}.day`]: {
              $regex: new RegExp(requestedDay, "i"),
            },
            [`${availabilityPath}.openTime`]: { $lte: time }, // openTime <= requested time
            [`${availabilityPath}.closeTime`]: { $gte: time }, // closeTime >= requested time
          },
        },

        // Debugging: Output availability to see if it's correctly filtered
        {
          $project: {
            _id: 1,
            profileImage: 1,
            "personalInfo.firstName": 1,
            "personalInfo.lastName": 1,
            "personalInfo.specialty": 1,
            [`${availabilityPath}`]: 1, // Project the availability being matched
          },
        },

        // Step 4: Lookup appointments to check conflicts
        {
          $lookup: {
            from: "appointments",
            let: { doctorId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: { $eq: ["$doctor", "$$doctorId"] }, // Match doctor
                  date: new Date(date), // Match date
                  time: time, // Match time
                  status: status[0], // Ensure no pending appointment
                },
              },
            ],
            as: "appointments",
          },
        },

        // Step 5: Remove doctors with pending appointments
        {
          $match: { appointments: { $size: 0 } },
        },

        // Step 6: Facet for pagination
        {
          $facet: {
            totalCount: [{ $count: "count" }], // Get total count of doctors
            paginatedDoctors: [{ $skip: skip }, { $limit: parseInt(limit) }],
          },
        },
      ]);

      // Debugging: Check the aggregation result

      const totalDoctors = result[0]?.totalCount[0]?.count || 0;
      const paginatedDoctors = result[0]?.paginatedDoctors || [];

      return res.status(200).send({
        doctors: paginatedDoctors,
        status: true,
        totalDoctors,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(totalDoctors / limit),
      });
    } else if (type) {
      const doctorsResult = await auth.aggregate([
        {
          $match: {
            role: "DOCTOR",
            "workingDaysDetails.homeTimings": { $ne: [] },
            "workingDaysDetails.homeTimings": {
              $elemMatch: {
                day: { $regex: new RegExp(requestedDay, "i") }, // Match requested day (case insensitive)
              },
            },
          },
        },

        {
          $lookup: {
            from: "appointments",
            localField: "_id",
            foreignField: "doctor",
            as: "appointments",
          },
        },

        // Filter out doctors who have any PENDING appointment

        // Filter today's homeTiming only
        {
          $addFields: {
            homeTimingToday: {
              $filter: {
                input: "$workingDaysDetails.homeTimings",
                as: "timing",
                cond: { $eq: ["$$timing.day", requestedDay] },
              },
            },
          },
        },

        // Replace full homeTimings with today's only
        {
          $addFields: {
            "workingDaysDetails.homeTimings": {
              $arrayElemAt: ["$homeTimingToday", 0],
            },
          },
        },

        {
          $project: {
            _id: 1,
            profileImage: 1,
            personalInfo: {
              firstName: 1,
              lastName: 1,
              specialty: 1,
            },
            workingDaysDetails: {
              homeTimings: 1,
            },
          },
        },

        // Facet for pagination and total count
        {
          $facet: {
            doctors: [{ $skip: skip }, { $limit: parseInt(limit) }],
            totalCount: [{ $count: "count" }],
          },
        },

        // Final shape of response
        {
          $project: {
            doctors: "$doctors",
            totalDoctors: {
              $ifNull: [{ $arrayElemAt: ["$totalCount.count", 0] }, 0],
            },
            page: { $literal: parseInt(page) },
            limit: { $literal: parseInt(limit) },
            totalPages: {
              $ceil: {
                $divide: [
                  { $ifNull: [{ $arrayElemAt: ["$totalCount.count", 0] }, 0] },
                  parseInt(limit),
                ],
              },
            },
            status: { $literal: true },
          },
        },
      ]);

      const data = doctorsResult[0];
      return res.status(200).send({
        ...data,
      });
    }
  } catch (error) {
    console.log("Error:", error.message); // Debugging log
    return res.status(500).send({
      status: false,
      message: error.message,
    });
  }
};

module.exports.aggregateAppointments = async (req, res) => {
  try {
    const data = await appointment.aggregate([
      {
        $match: { patientName: { $ne: "" } },
      },
      {
        $lookup: {
          from: "auths",
          localField: "doctor",
          foreignField: "_id",
          as: "doctorDetails",
        },
      },
      {
        $unwind: "$doctorDetails",
      },
      {
        $group: {
          _id: {
            email: "$doctorDetails.email",
            profileImage: "$doctorDetails.profileImage",
          },
        },
      },
    ]);

    res.send(data);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.createAppointment = async (req, res) => {
  const patientId = req.user._id;
  const { patientName } = req.body;
  const file = req.files;

  try {
    await appointmentValidation.validateAsync(req.body);
    await auth.findByIdAndUpdate(patientId, { name: patientName });
    const latest = await appointment.findOne().sort({ createdAt: -1 });

    // Determine the starting point for the counter
    let appointmentCounter = 1;
    if (latest) {
      const lastappointmentNum = latest.appointmentNum;
      const lastCounter = parseInt(lastappointmentNum.slice(3), 10);
      appointmentCounter = lastCounter + 1;
    }

    // Format the counter with leading zeros
    const formattedID = appointmentCounter.toString().padStart(3, "0");

    let reportS3Url = [];
    if (file?.length > 0) {
      for (const data of file) {
        const url = await uploadToS3(data.buffer, data.originalname, "reports");
        reportS3Url.push(url);
      }
    };  

    const createdAppointment = await appointment.create({
      ...req.body,
      appointmentNum: "MDC" + formattedID,
      reports: reportS3Url,
      patient: req.user._id,
    });
    res
      .status(200)
      .send(
        sendResponse(
          true,
          createdAppointment,
          "SuccessFully created appointment"
        )
      );
  } catch (error) {
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
