import { facultyDisplayName } from "./profileUpdateEmail.js";
import { summarizeProfileChanges } from "./profileChangeSummary.js";

const STATUSES = ["pending", "sending", "retry", "sent", "skipped", "failed"];
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

const COVERAGE =
    "A row is a faculty member who saved their own profile while profile-update email was enabled. Edits made by a superadmin are not included. A notice is kept for one year after the email is sent. Phone numbers, email addresses, and the text they wrote are not in this response.";

const iso = (value) => {
    if (!value) return null;
    const time = new Date(value).getTime();
    return Number.isFinite(time) ? new Date(time).toISOString() : null;
};

const time = (value) => {
    const parsed = Date.parse(value || "");
    return Number.isFinite(parsed) ? parsed : 0;
};

const publicPhoto = (url) => {
    const value = String(url || "").trim();
    if (!/^https?:\/\//i.test(value)) return "";
    return value.replace(/^http:\/\/res\.cloudinary\.com\//i, "https://res.cloudinary.com/");
};

const sessionChanges = (notice) => {
    const changes = summarizeProfileChanges(notice.baseline, notice.latest);
    if (changes.length > 0) return changes;
    return [{ title: "Profile", items: ["No net change remained in this session."] }];
};

const emptyStatusCounts = () => Object.fromEntries(STATUSES.map((status) => [status, 0]));

export function assembleProfileEditReport(notices, facultyByKerberos) {
    const grouped = new Map();
    const sectionFaculty = new Map();
    const sectionSessions = new Map();
    const statusCounts = emptyStatusCounts();
    let editSessions = 0;

    for (const notice of notices) {
        const kerberos = String(notice?.kerberos || "").trim().toLowerCase();
        if (!kerberos) continue;
        editSessions += 1;
        if (STATUSES.includes(notice.status)) statusCounts[notice.status] += 1;

        const at = iso(notice.lastChangeAt || notice.createdAt);
        const changes = sessionChanges(notice);
        for (const section of changes) {
            if (section.title === "Profile") continue;
            sectionSessions.set(section.title, (sectionSessions.get(section.title) || 0) + 1);
            if (!sectionFaculty.has(section.title)) sectionFaculty.set(section.title, new Set());
            sectionFaculty.get(section.title).add(kerberos);
        }

        const session = {
            status: notice.status || "",
            firstChangeAt: iso(notice.firstChangeAt || notice.createdAt || notice.lastChangeAt),
            lastChangeAt: at,
            sentAt: iso(notice.sentAt),
            changes,
            noticeName: String(notice.name || "").trim(),
            photoUrl: publicPhoto(notice.latest?.profile_image_url),
        };
        const existing = grouped.get(kerberos);
        if (existing) existing.sessions.push(session);
        else grouped.set(kerberos, { kerberos, sessions: [session] });
    }

    const faculty = [...grouped.values()].map((person) => {
        const directory = facultyByKerberos.get(person.kerberos);
        const named = [...person.sessions].sort(
            (a, b) => time(b.lastChangeAt) - time(a.lastChangeAt),
        ).find((session) => session.noticeName);
        const ordered = [...person.sessions].sort((a, b) => time(b.lastChangeAt) - time(a.lastChangeAt));
        const sessions = ordered.map(({ noticeName, photoUrl, ...session }) => session);
        const sections = [...new Set(sessions.flatMap((session) => session.changes.map((section) => section.title)))]
            .filter((title) => title !== "Profile");
        return {
            kerberos: person.kerberos,
            name: named?.noticeName || (directory ? facultyDisplayName(directory) : person.kerberos),
            department: directory?.department?.name || "",
            photoUrl: publicPhoto(directory?.profile_image_url) || ordered[0]?.photoUrl || "",
            editSessions: sessions.length,
            lastChangeAt: sessions[0]?.lastChangeAt || null,
            latestStatus: sessions[0]?.status || "",
            sections,
            sessions,
        };
    }).sort((a, b) => time(b.lastChangeAt) - time(a.lastChangeAt));

    const sectionCounts = [...sectionSessions.entries()]
        .map(([title, sessions]) => ({
            title,
            sessions,
            faculty: sectionFaculty.get(title)?.size || 0,
        }))
        .sort((a, b) => b.faculty - a.faculty || b.sessions - a.sessions);

    return {
        generatedAt: new Date().toISOString(),
        coverage: COVERAGE,
        summary: {
            facultyCount: faculty.length,
            editSessions,
            ...statusCounts,
            sectionCounts,
        },
        faculty,
    };
}

const boundedInt = (value, fallback, min, max) => {
    const parsed = Number.parseInt(String(value ?? ""), 10);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
};

const matchesQuery = (person, needle) =>
    [person.name, person.kerberos, person.department, ...(person.sections || [])]
        .join(" ")
        .toLowerCase()
        .includes(needle);

export function paginateProfileEditReport(report, query = {}) {
    const limit = boundedInt(query.limit, DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE);
    const needle = String(query.q || "").trim().toLowerCase();
    const matched = needle ? report.faculty.filter((person) => matchesQuery(person, needle)) : report.faculty;
    const total = matched.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(boundedInt(query.page, 1, 1, 1_000_000), totalPages);
    const start = (page - 1) * limit;
    return {
        ...report,
        pagination: { page, limit, total, totalPages, q: needle },
        faculty: matched.slice(start, start + limit),
    };
}
