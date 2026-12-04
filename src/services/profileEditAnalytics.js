import ProfileUpdateNotice from "../models/profileUpdateNotice.js";
import Faculty from "../models/faculty.js";
import { escapeRegex } from "../domain/facultyDirectory.js";
import { assembleProfileEditReport } from "./profileEditReport.js";

async function facultyByKerberos(kerberosIds) {
    if (kerberosIds.length === 0) return new Map();
    const docs = await Faculty.find({
        $or: kerberosIds.map((kerberos) => ({ email: new RegExp(`^${escapeRegex(kerberos)}@`, "i") })),
    })
        .select("email title firstName lastName department profile_image_url")
        .populate("department", "name")
        .lean();
    const byKerberos = new Map();
    for (const faculty of docs) {
        const id = String(faculty.email || "").split("@")[0].toLowerCase();
        if (id && !byKerberos.has(id)) byKerberos.set(id, faculty);
    }
    return byKerberos;
}

export async function buildProfileEditReport() {
    const notices = await ProfileUpdateNotice.find({})
        .select("kerberos name status baseline latest firstChangeAt lastChangeAt sentAt createdAt")
        .lean();
    const kerberosIds = [...new Set(
        notices.map((notice) => String(notice.kerberos || "").trim().toLowerCase()).filter(Boolean),
    )];
    return assembleProfileEditReport(notices, await facultyByKerberos(kerberosIds));
}
