const express = require("express");
const upload = require("../../middlewares/upload");
const { sendResponse } = require("../../utils/helper");
const {uploadToS3} = require("../../utils/s3Uploader");
const router = express.Router();

router.post("/", upload.single("file"), async (req, res) => {
  const file = req.file;
  try {
    if (!file) {
      return res
        .status(400)
        .send(sendResponse(false, null, "No file uploaded"));
    }
    console.log(file,"file");
    
    const s3Url = await uploadToS3(file.buffer, file.originalname, "images");
    res
      .status(200)
      .send(sendResponse(true, { url: s3Url }, "File uploaded successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
});

module.exports = router;
