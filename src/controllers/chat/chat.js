const moment = require("moment");
const path = require("path");
const chat = require("../../models/chat/chat");
const { sendResponse, paginateData } = require("../../utils/helper");
const { default: mongoose } = require("mongoose");
const { authRoles } = require("../../utils/enums");
const auth = require("../../models/auth/auth");
const { uploadToS3, getMimeType } = require("../../utils/s3Uploader");

module.exports.sendMsg = async (req, res) => {
  const senderId = req.user._id;
  const { receiver } = req.body;
  const file = req.files;

  try {
    const time = moment().format("hh:mm a");
    let fileUrls = [];
    if (file?.length > 0) {
      for (const data of file) {
        const url = await uploadToS3(data.buffer, data.originalname, "chat");
        const ext = path.extname(data.originalname);
        const fileType = getMimeType(ext);
        fileUrls.push({
          url,
          fileType,
          name: data.originalname,
        });
      }
    }

    const create = new chat({
      sender: senderId,
      time,
      file: fileUrls,
      read: req.io.sockets.adapter.rooms.get(receiver) ? true : false,
      ...req.body,
    });
    await create.save();
    await create.populate([
      {
        path: "sender",
        select: "profileImage personalInfo name",
      },
      {
        path: "receiver",
        select:
          "profileImage personalInfo.firstName personalInfo.lastName name",
      },
    ]);
    req.io.to(receiver).emit("receiveMsg", {
      status: true,
      create,
    });
    req.io.to(receiver).emit("unReadCount", 1);
    res.status(200).send(sendResponse(true, create, "Message Send"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.msgHistory = async (req, res) => {
  const { sender } = req.params;
  const { page = 1, limit = 10 } = req.query;
  let receiver = req.user?.assistantOf || req.user._id;
  try {
    let query = {};

    if (receiver && sender) {
      await chat.updateMany(
        { sender: sender, receiver: receiver, read: false }, // swapped!
        { $set: { read: true } }
      );
      query.$or = [
        { sender: sender, receiver: receiver },
        { sender: receiver, receiver: sender },
      ];
    }
    const populateOptions = [
      {
        path: "sender",
        select: "profileImage personalInfo name",
      },
      {
        path: "receiver",
        select:
          "profileImage personalInfo.firstName personalInfo.lastName name",
      },
    ];
    const result = await chat.find(query).populate(populateOptions);
    // const result = await paginateData(
    //   chat,
    //   page,
    //   limit,
    //   query,
    //   {},
    //   populateOptions,
    //   true
    // );
    res.send({
      status: true,
      data: result,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.msgList = async (req, res) => {
  const myId = req.user?.assistantOf || req.user._id;
  const { doctorId } = req.query;

  try {
    const doctorObjectId = doctorId
      ? new mongoose.Types.ObjectId(doctorId)
      : null;

    let myList = await chat.aggregate([
      {
        $match: {
          $or: [
            { sender: new mongoose.Types.ObjectId(myId) },
            { receiver: new mongoose.Types.ObjectId(myId) },
          ],
        },
      },
      {
        $addFields: {
          chatPartner: {
            $cond: [
              { $eq: ["$sender", new mongoose.Types.ObjectId(myId)] },
              "$receiver",
              "$sender",
            ],
          },
          isUnread: {
            $cond: [
              {
                $and: [
                  { $eq: ["$receiver", new mongoose.Types.ObjectId(myId)] },
                  { $eq: ["$read", false] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
      {
        $lookup: {
          from: "auths",
          localField: "chatPartner",
          foreignField: "_id",
          as: "partnerDetails",
        },
      },
      {
        $unwind: "$partnerDetails",
      },
      {
        $addFields: {
          partnerName: {
            $cond: {
              if: { $eq: ["$partnerDetails.role", authRoles[1]] }, // doctor
              then: {
                $concat: [
                  "$partnerDetails.personalInfo.firstName",
                  " ",
                  "$partnerDetails.personalInfo.lastName",
                ],
              },
              else: "$partnerDetails.name", // patient
            },
          },
          partnerImage: "$partnerDetails.profileImage",
          specialty: "$partnerDetails.personalInfo.specialty",
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $group: {
          _id: "$chatPartner",
          latestMessage: { $first: "$message" },
          file:{$first:"$file"},
          latestMessageTime: { $first: "$time" },
          unreadCount: { $sum: "$isUnread" },
          partnerName: { $first: "$partnerName" },
          partnerImage: { $first: "$partnerImage" },
          specialty: { $first: "$specialty" },
        },
      },
      {
        $addFields: {
          prioritySort: {
            $cond: [
              doctorObjectId ? { $eq: ["$_id", doctorObjectId] } : false,
              0,
              1,
            ],
          },
        },
      },
      {
        $sort: {
          prioritySort: 1,
          latestMessageTime: -1,
        },
      },
    ]);

    // Check if doctorId was provided and not found in results
    if (
      doctorObjectId &&
      !myList.some((item) => item._id.toString() === doctorObjectId.toString())
    ) {
      const doctor = await auth.findOne({ _id: doctorObjectId });

      if (doctor) {
        const partnerName =
          doctor.role === authRoles[1] // doctor
            ? `${doctor.personalInfo?.firstName || ""} ${
                doctor.personalInfo?.lastName || ""
              }`.trim()
            : doctor.name;

        const doctorChatPlaceholder = {
          _id: doctor._id,
          latestMessage: null,
          latestMessageTime: null,
          unreadCount: 0,
          partnerName,
          partnerImage: doctor.profileImage || null,
          specialty: doctor.personalInfo?.specialty || null,
        };

        myList.unshift(doctorChatPlaceholder); // add to beginning
      }
    }

    res.send(sendResponse(true, myList, "Messages fetched successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.unreadMsgCount = async (req, res) => {
  const myId = req.user?.assistantOf || req.user._id;

  try {
    const unReadMsg = await chat.countDocuments({
      receiver: myId,
      read: false,
    });
    res.send({ unReadMsg });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
