import type { CognitivePreferences } from "./preferences";

export function uiCaps(prefs: CognitivePreferences) {
    const level = prefs.complexityLevel;
    const focus = !!prefs.focusMode;
    const detail = prefs.detailMode ?? "summary";

    const isSimple = level === "simple";
    const isDetailed = level === "detailed";

    return {
        level,

        // Hints e cards secundários
        showHints: !focus,
        showSecondaryCards: !focus && !isSimple,
        showRecentTasks: !focus && !isSimple,

        // Tasks
        showExtraActions: !focus && !isSimple,
        showReorderControls: !focus && !isSimple,
        showPriorityBadge: !isSimple && !focus,
        showDescription: !isSimple && !focus,
        showChecklistProgress: !isSimple,
        showChecklistItems: isDetailed && detail === "detailed" && !focus,

        // Pomodoro
        showPomodoroPhases: !focus && !isSimple,
        showPomodoroAdjustments: !focus && isDetailed,

        // textos
        allowDetailedLabels: isDetailed && prefs.detailMode === "detailed",
    };
}