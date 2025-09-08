const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { sendResponse, emailAuth, transporter } = require("../../utils/helper");
const { registerValidation } = require("../../utils/validationSchema");
const auth = require("../../models/auth/auth");
const otp = require("../../models/otp");

const generateRandomNumber = () => Math.floor(100000 + Math.random() * 900000);

module.exports.register = async (req, res) => {
  const { password, email, phoneNumber, role } = req.body;
  try {
    await registerValidation.validateAsync(req.body);
    const query = {};
    if (email && phoneNumber) {
      query.$or = [{ email }, { phoneNumber }];
    } else if (email) {
      query.email = email;
    } else if (phoneNumber) {
      query.phoneNumber = phoneNumber;
    }
    // Check if user already exists based on the provided fields
    const alreadyExist = await auth.findOne(query);

    if (alreadyExist) {
      return res
        .status(400)
        .send(sendResponse(false, null, "User already exists"));
    }
    const hashPass = await bcrypt.hash(password, 10);

    const latest = await auth.findOne({}, "personId").sort({ createdAt: -1 });

    let personCounter = 1;
    if (latest) {
      const lastpersonId = latest.personId;

      const lastCounter = parseInt(lastpersonId.slice(3), 10);

      personCounter = lastCounter + 1;
    }
    const formattedID = personCounter.toString().padStart(3, "0");
    console.log(formattedID, "formattedID");

    const createUser = await auth.create({
      ...req.body,
      personId: "PER" + formattedID,
      password: hashPass,
    });
    res
      .status(200)
      .send(sendResponse(true, createUser, "User created successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.CodeSend = async (req, res) => {
  const { email, phoneNumber } = req.body;
  const randomCode = generateRandomNumber();

  try {
    if (email) {
      const mailOptions = {
        from: process.env.SMTP_EMAIL,
        to: email,
        subject: "Your Verification Code",
        text: `Hello,
  
  We received a request to verify your email address. Please use the following code to complete the verification:
  
  ${randomCode}
  
  If you did not request this, please ignore this email.
  
  Thank you,
  The Team`,
      };
      const findUser = await auth.findOne({ email });
      const otpSave = new otp({ user: findUser?._id, code: randomCode });
      transporter.sendMail(mailOptions, async (error, info) => {
        if (error) {
          return res.status(500).send(sendResponse(false, null, error));
        }
        await otpSave.save();
        return res
          .status(200)
          .send(sendResponse(true, null, "Code sent successfully"));
      });
    } else if (phoneNumber) {
      const findUser = await auth.findOne({ phoneNumber });
      const otpSave = new otp({ user: findUser?._id, code: randomCode });
      await otpSave.save();
      return res
        .status(200)
        .send(sendResponse(true, null, "Code sent successfully"));
    } else {
      return res
        .status(400)
        .send(sendResponse(false, null, "Email or phone number required"));
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.validateCode = async (req, res) => {
  const { code, email, phoneNumber } = req.body;
  try {
    const query = {};
    if (email) query.email = email;
    if (phoneNumber) query.phoneNumber = phoneNumber;
    const findUser = await auth.findOne(query);
    const findOtp = await otp.findOne({ user: findUser?._id, code });
    if (!findOtp) {
      return res.status(400).send(sendResponse(false, null, "Invalid code"));
    }
    const currentTime = new Date();
    const otpTime = findOtp.expiresAt;
    if (currentTime > otpTime) {
      return res.status(400).send(sendResponse(false, null, "Code expired"));
    }
    const userData = await auth.findById(findUser?._id);
    userData.isVerified = true;
    await userData.save();
    await otp.deleteMany({ user: findUser?._id });
    const token = jwt.sign(
      {
        _id: userData._id,
        role: userData.role,
        assistantOf: userData?.assistantOf,
      },
      process.env.JWT_SECRET
    );
    res
      .status(200)
      .send(
        sendResponse(true, { userData, token }, "Code verified successfully")
      );
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.resendCode = async (req, res) => {
  const { email, phoneNumber } = req.body;
  const randomCode = generateRandomNumber();
  try {
    if (email) {
      const mailOptions = {
        from: process.env.SMTP_EMAIL,
        to: email,
        subject: "Your Verification Code",
        text: `Hello,
    
    We received a request to verify your email address. Please use the following code to complete the verification:
    
    ${randomCode}
    
    If you did not request this, please ignore this email.
    
    Thank you,
    The Team`,
      };
      const findUser = await auth.findOne({ email });
      await otp.deleteMany({ user: findUser?._id });
      const otpSave = new otp({ user: findUser?._id, code: randomCode });
      transporter.sendMail(mailOptions, async (error, info) => {
        if (error) {
          return res.status(500).send(sendResponse(false, null, error));
        }
        await otpSave.save();
        return res
          .status(200)
          .send(sendResponse(true, null, "Code sent successfully"));
      });
    } else if (phoneNumber) {
      const findUser = await auth.findOne({ phoneNumber });
      await otp.deleteMany({ user: findUser?._id });
      const otpSave = new otp({ user: findUser?._id, code: randomCode });
      await otpSave.save();
      return res
        .status(200)
        .send(sendResponse(true, null, "Code sent successfully"));
    } else {
      return res
        .status(400)
        .send(sendResponse(false, null, "Email or phone number required"));
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.login = async (req, res) => {
  const { password, username, role } = req.body;
  try {
    const findUser = await auth.findOne({
      $or: [{ email: username }, { phoneNumber: username }],
      role,
    });
    if (!findUser) {
      return res.status(400).send(sendResponse(false, null, "User not found"));
    }
    const checkPass = await bcrypt.compare(password, findUser.password);
    if (!checkPass) {
      return res
        .status(400)
        .send(sendResponse(false, null, "Password does't match"));
    }
    if (!findUser?.isVerified) {
      return res
        .status(400)
        .send(sendResponse(false, null, "Need to verify your account first"));
    }
    const token = jwt.sign(
      {
        _id: findUser._id,
        role: findUser.role,
        assistantOf: findUser?.assistantOf,
      },
      process.env.JWT_SECRET
    );

    res
      .status(200)
      .send(sendResponse(true, { findUser, token }, "Login successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    const query = {};
    if (email) query.email = email;
    const findUser = await auth.findOne(query);
    if (!findUser) {
      return res.status(400).send(sendResponse(false, null, "User not found"));
    }
    const randomCode = generateRandomNumber();
    const mailOptions = {
      from: process.env.SMTP_EMAIL,
      to: email,
      subject: "Your Verification Code",
      text: `Hello,
      
      We received a request to verify your email address. Please use the following code to complete the verification:
      
      ${randomCode}
      
      If you did not request this, please ignore this email.
      
      Thank you,
      The Team`,
    };
    transporter.sendMail(mailOptions, async (error, info) => {
      if (error) {
        return res.status(500).send(sendResponse(false, null, error));
      }
      await otp.deleteMany({ user: findUser?._id });
      const otpSave = new otp({ user: findUser?._id, code: randomCode });
      await otpSave.save();
      return res
        .status(200)
        .send(sendResponse(true, null, "Code sent successfully"));
    });
  } catch (error) {
    console.error(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.resetPassword = async (req, res) => {
  const { code, password, email } = req.body;
  try {
    const userData = await auth.findOne({ email });
    const findOtp = await otp.findOne({ user: userData?._id, code });
    if (!findOtp) {
      return res.status(400).send(sendResponse(false, null, "Invalid code"));
    }
    const currentTime = new Date();
    const otpTime = findOtp.expiresAt;
    if (currentTime > otpTime) {
      return res.status(400).send(sendResponse(false, null, "Code expired"));
    }
    const hashPass = await bcrypt.hash(password, 10);
    await auth.findByIdAndUpdate(userData?._id, { password: hashPass });
    await otp.deleteMany({ user: userData?._id });
    const token = jwt.sign(
      {
        _id: userData._id,
        role: userData.role,
        assistantOf: userData?.assistantOf,
      },
      process.env.JWT_SECRET
    );
    res
      .status(200)
      .send(
        sendResponse(true, { userData, token }, "Password reset successfully")
      );
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
