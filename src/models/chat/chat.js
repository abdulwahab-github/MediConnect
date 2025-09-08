const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: "Auth" },
    time: String,
    message: String,
    file: [{
        url:String,
        fileType:String,
        name:String,
    }],
    // fileType: String,
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("chat", chatSchema);
