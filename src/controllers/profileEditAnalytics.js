import { successResponse } from "../lib/responseUtils.js";
import { asyncErrorHandler } from "../middleware/errorHandler.js";
import { buildProfileEditReport } from "../services/profileEditAnalytics.js";
import { paginateProfileEditReport } from "../services/profileEditReport.js";

export const getProfileEditAnalytics = asyncErrorHandler(async (req, res) => {
    const report = paginateProfileEditReport(await buildProfileEditReport(), req.query);
    return successResponse(res, report, "Profile edit ledger.");
});
