import test from "node:test";
import assert from "node:assert/strict";
import { summarizeProfileChanges } from "../src/services/profileChangeSummary.js";
import { assembleProfileEditReport, paginateProfileEditReport } from "../src/services/profileEditReport.js";

const before = {
    title: "Prof.",
    firstName: "A",
    lastName: "B",
    metric_visibility: { h_index: true },
    background: "Old text",
    qualifications: ["B.Tech"],
    phone: "123",
    external_links: [{ label: "Lab", url: "https://lab.example.org" }],
};

const after = {
    ...before,
    profile_image_url: "https://cdn.example.org/new.jpg",
    metric_visibility: { h_index: false },
    background: "New text about research",
    background_visible: true,
    qualifications: ["b.tech", "Ph.D."],
    phone: "",
    external_links: [
        { label: "Group", url: "https://lab.example.org" },
        { label: "Scholar", url: "https://scholar.example.org" },
    ],
};

test("ledger summary names the section and drops private text", () => {
    const summary = JSON.stringify(summarizeProfileChanges(before, after));
    assert.match(summary, /H-index hidden/);
    assert.match(summary, /Shown on the public profile/);
    for (const leaked of ["123", "New text", "Ph.D.", "cdn.example.org", "scholar.example.org", "Old text"]) {
        assert.equal(summary.includes(leaked), false, leaked);
    }
});

test("report counts distinct faculty, orders sessions, and ignores a blank kerberos", () => {
    const notices = [
        {
            kerberos: "  Ravi ",
            name: "",
            status: "sent",
            baseline: before,
            latest: before,
            firstChangeAt: "2026-01-01T00:00:00.000Z",
            lastChangeAt: "2026-01-02T00:00:00.000Z",
            sentAt: "2026-01-02T00:10:00.000Z",
        },
        {
            kerberos: "ravi",
            name: "Dr. Ravi Iyer",
            status: "pending",
            baseline: before,
            latest: after,
            firstChangeAt: "2026-03-01T00:00:00.000Z",
            lastChangeAt: "2026-03-02T00:00:00.000Z",
        },
        {
            kerberos: "asha",
            name: "Prof. Asha Menon",
            status: "sent",
            baseline: before,
            latest: { ...before, profile_image_url: "https://cdn.example.org/asha.jpg" },
            lastChangeAt: "2026-02-01T00:00:00.000Z",
        },
        { kerberos: " ", status: "sent", baseline: before, latest: after },
    ];
    const faculty = new Map([
        ["ravi", { title: "Dr.", firstName: "Ravi", lastName: "Iyer", department: { name: "Computer Science" } }],
    ]);

    const report = assembleProfileEditReport(notices, faculty);
    assert.equal(report.summary.facultyCount, 2);
    assert.equal(report.summary.editSessions, 3);
    assert.equal(report.summary.pending, 1);
    assert.equal(report.summary.sent, 2);
    assert.equal(report.summary.editSessions, report.faculty.reduce((sum, person) => sum + person.editSessions, 0));

    const ravi = report.faculty.find((person) => person.kerberos === "ravi");
    assert.equal(ravi.name, "Dr. Ravi Iyer");
    assert.equal(ravi.department, "Computer Science");
    assert.equal(ravi.latestStatus, "pending");
    assert.equal(ravi.photoUrl, "https://cdn.example.org/new.jpg");
    assert.equal(ravi.sessions.some((session) => "photoUrl" in session), false);
    assert.equal(ravi.sessions[0].status, "pending");
    assert.equal(ravi.sessions[1].changes[0].items[0], "No net change remained in this session.");
    assert.equal(JSON.stringify(ravi).includes("123"), false);
    assert.equal(JSON.stringify(ravi).includes("Ph.D."), false);
    assert.equal(Object.hasOwn(ravi.sessions[0], "noticeName"), false);

    const photo = report.summary.sectionCounts.find((section) => section.title === "Profile photo");
    assert.deepEqual(photo, { title: "Profile photo", sessions: 2, faculty: 2 });
    assert.equal(report.faculty[0].kerberos, "ravi");
});

test("pagination keeps full totals and returns one page of people", () => {
    const faculty = ["asha", "ravi", "noor"].map((kerberos, index) => ({
        kerberos,
        name: kerberos,
        department: index === 1 ? "Computer Science" : "Design",
        sections: ["Profile photo"],
        sessions: [],
        editSessions: 1,
        lastChangeAt: null,
        latestStatus: "sent",
    }));
    const full = {
        summary: { facultyCount: 3, editSessions: 3 },
        faculty,
    };
    const page = paginateProfileEditReport(full, { page: "2", limit: "1" });
    assert.equal(page.summary.facultyCount, 3);
    assert.deepEqual(page.pagination, { page: 2, limit: 1, total: 3, totalPages: 3, q: "" });
    assert.deepEqual(page.faculty.map((person) => person.kerberos), ["ravi"]);

    const searched = paginateProfileEditReport(full, { q: "computer", limit: "25" });
    assert.equal(searched.pagination.total, 1);
    assert.equal(searched.faculty[0].kerberos, "ravi");
    assert.equal(paginateProfileEditReport(full, { page: "99", limit: "1" }).pagination.page, 3);
});
