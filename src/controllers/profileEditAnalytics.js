import { successResponse } from "../lib/responseUtils.js";
import { asyncErrorHandler } from "../middleware/errorHandler.js";
import { buildProfileEditReport } from "../services/profileEditAnalytics.js";

export const getProfileEditAnalytics = asyncErrorHandler(async (_req, res) => {
    const report = await buildProfileEditReport();
    return successResponse(res, report, "Profile edit ledger.");
});
