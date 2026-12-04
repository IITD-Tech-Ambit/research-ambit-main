import { describeProfileChanges } from "./profileUpdateEmail.js";

const METRIC_LABELS = ["H-index", "Citations", "Papers", "Patents"];

const CHANGE_WORD = {
    added: "Added",
    removed: "Removed",
    changed: "Updated",
    updated: "Updated",
};

const labelChange = (title, change) => {
    if (title === "Research metrics") {
        const metric = METRIC_LABELS.find((name) => String(change.text).startsWith(name));
        if (metric && (change.type === "shown" || change.type === "hidden")) {
            return change.type === "shown" ? `${metric} shown` : `${metric} hidden`;
        }
    }
    if (change.type === "shown") return "Shown on the public profile";
    if (change.type === "hidden") return "Hidden from the public profile";
    return CHANGE_WORD[change.type] || "Updated";
};

export const summarizeProfileChanges = (baseline = {}, latest = {}) =>
    describeProfileChanges(baseline, latest).map((section) => ({
        title: section.title,
        items: section.changes.map((change) => labelChange(section.title, change)),
    }));
