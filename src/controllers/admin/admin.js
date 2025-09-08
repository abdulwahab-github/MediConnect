const location = require("../../models/admin/location");
const { sendResponse, paginateData } = require("../../utils/helper");
const appointment = require("../../models/patient/appointment");
const auth = require("../../models/auth/auth");
const { authRoles, status } = require("../../utils/enums");
const manager = require("../../models/admin/manager");

module.exports.dashboard = async (req, res) => {
  try {
    const locationsStats = await location
      .find({}, "name patient")
      .sort({ createdAt: -1 })
      .limit(4);
    const myLocations = await location
      .find({}, "name patient manager")
      .sort({ createdAt: -1 })
      .limit(10);
    const appointments = await appointment
      .find({}, "patientName patientPhoneNum date")
      .sort({ createdAt: -1 })
      .limit(10);

    res.send({
      locationsStats,
      myLocations,
      appointments,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.addLocation = async (req, res) => {
  const adminId = req.user._id;
  try {
    const locationCreate = new location({
      ...req.body,
      admin: adminId,
    });
    await locationCreate.save();
    res.status(200).send(sendResponse(true, locationCreate));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.getLocation = async (req, res) => {
  const adminId = req.user._id;
  const { page = 1, limit = 10, search } = req.query;
  try {
    let query = {
      admin: adminId,
    };
    if (search) {
      query.name = { $regex: new RegExp(search, "i") };
    }
    const result = await paginateData(location, page, limit, query);
    res.send(result);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.deleteLocation = async (req, res) => {
  const { id } = req.params;
  try {
    const deleteLoca = await location.findByIdAndDelete(id);
    res.status(200).send(sendResponse(true, deleteLoca));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.getLocationById = async (req, res) => {
  const { id } = req.params;
  const { search, limit = 10 } = req.query;
  try {
    let findLoc = await location.findById(id).select("-createdAt -updatedAt");
    const currentDate = new Date();
    const lastWeekDate = new Date();
    lastWeekDate.setDate(currentDate.getDate() - 7);

    const totalPat = await auth.countDocuments({
      isVerified: true,
      role: authRoles[3],
    });

    const newPat = await auth.countDocuments({
      isVerified: true,
      role: authRoles[3],
      createdAt: {
        $gte: lastWeekDate,
        $lte: currentDate,
      },
    });

    // Build regex only if search is provided
    const patientNameRegex = search ? new RegExp(search, "i") : null;

    let LocPatient = await appointment.aggregate([
      { $sort: { date: -1 } },
      {
        $group: {
          _id: "$patient",
          latestAppointment: { $first: "$$ROOT" },
        },
      },
      {
        $lookup: {
          from: "auths",
          localField: "_id",
          foreignField: "_id",
          as: "authDetails",
        },
      },
      { $unwind: { path: "$authDetails", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          patientID: "$authDetails.personId",
          patientName: "$latestAppointment.patientName",
          dateOfBirth: {
            $cond: {
              if: { $ifNull: ["$authDetails.dateOfBirth", false] },
              then: "$authDetails.dateOfBirth",
              else: "---",
            },
          },
          patientAge: "$latestAppointment.patientAge",
          patientGender: "$latestAppointment.patientGender",
          addDate: "$latestAppointment.date",
          lastVisitDate: "$latestAppointment.createdAt",
        },
      },
      // ✅ Now apply search filtering based on projected patientName
      ...(patientNameRegex
        ? [{ $match: { patientName: { $regex: patientNameRegex } } }]
        : []),
      { $limit: parseInt(limit) },
    ]);

    return res.send({
      findLoc,
      totalPat,
      newPat,
      patients: LocPatient,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.getAppointment = async (req, res) => {
  const { page = 1, limit = 10, search } = req.query;
  try {
    let query = {};
    if (search) query.patientName = { $regex: new RegExp(search, "i") };

    const findApp = await paginateData(
      appointment,
      page,
      limit,
      query,
      "patientName patientEmail patientPhoneNum date time"
    );
    res.send(findApp);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.deleteAppointment = async (req, res) => {
  const { id } = req.params;
  try {
    const findApp = await appointment.findById(id, "status date");

    if (
      findApp?.status === status[0] && // status is 'PENDING'
      findApp.date >= new Date() // appointment is today or in the future
    ) {
      return res
        .status(400)
        .send(
          sendResponse(
            false,
            null,
            "Appointment cannot be deleted as it is still pending for today or a future date."
          )
        );
    }
    await appointment.findByIdAndDelete(id);
    res.send(sendResponse(true, null, "Deleted Successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.addManager = async (req, res) => {
  const adminId = req.user._id;
  try {
    const managerCreate = new manager({
      ...req.body,
      admin: adminId,
    });
    await managerCreate.save();
    res.status(200).send(sendResponse(true, managerCreate));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.getManager = async (req, res) => {
  const adminId = req.user._id;
  const { page = 1, limit = 10, search } = req.query;
  try {
    let query = {
      admin: adminId,
    };
    if (search) {
      query["$or"] = [
        {
          name: { $regex: new RegExp(search, "i") },
        },
        {
          locationName: { $regex: new RegExp(search, "i") },
        },
      ];
    }
    const result = await paginateData(manager, page, limit, query);
    res.send(result);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.deleteManager = async (req, res) => {
  const { id } = req.params;
  try {
    await manager.findByIdAndDelete(id);
    res.send(sendResponse(true, null, "Deleted Successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
