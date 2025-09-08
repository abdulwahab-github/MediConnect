const express = require("express");
const { verifyAdminToken } = require("../../middlewares/jwtToken");
const { addLocation, getLocation, deleteLocation, getLocationById, getAppointment, deleteAppointment, addManager, getManager, deleteManager, dashboard } = require("../../controllers/admin/admin");
const router  = express.Router();



router.get("/dashboard",verifyAdminToken,dashboard)

router.post("/location",verifyAdminToken,addLocation)
router.get("/location",verifyAdminToken,getLocation)
router.get("/location/:id",verifyAdminToken,getLocationById)
router.delete("/location/:id",verifyAdminToken,deleteLocation);


router.get("/appointment",verifyAdminToken,getAppointment)
router.delete("/appointment/:id",verifyAdminToken,deleteAppointment)

router.post("/manager",verifyAdminToken,addManager)
router.get("/manager",verifyAdminToken,getManager)
router.delete("/manager/:id",verifyAdminToken,deleteManager);


module.exports = router