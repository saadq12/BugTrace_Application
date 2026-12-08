
import express from "express";
import { authController } from "../controllers/authController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", authController.registerUser);
router.post("/login", authController.loginUser);
router.get("/me", protect, authController.getMe);
router.post("/logout", protect, authController.logoutUser);
router.patch("/change-password", protect, authController.changePassword);




export default router;
