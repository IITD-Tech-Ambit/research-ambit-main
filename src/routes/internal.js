import { Router } from "express";
import { getProfileEditAnalytics } from "../controllers/profileEditAnalytics.js";

const router = Router();

router.get("/profile-edits", getProfileEditAnalytics);

export default router;
