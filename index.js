const express = require("express");
const cors = require("cors");
require("dotenv").config();
const routers = require("./src/allRoutes");
const { connectWithRetry } = require("./src/config/dbConfig");
const nodemailer = require("nodemailer");
const http = require("http");
const initializeSocket = require("./src/socket")
const cronJobs = require("./src/utils/cronJobs")

const app = express();
const server = http.createServer(app);
const io = initializeSocket(server); // `io` should now be properly returned
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, true);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  })
);
app.use((req, res, next) => {
  req.io = io;
  next();
});
app.use("/uploads/", express.static("uploads"));
app.use("/", routers);

app.get("/", (req, res) => {
  console.log("backend is working fine");
});
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  const restApiUrl = `http://localhost:${PORT}`;
  console.log(`REST API URL: ${restApiUrl}`);
  
  console.log(`Server running on port ${PORT}`);
  connectWithRetry();
});
 