"use client"

import { Checkbox } from "@/components/ui/checkbox"
import type { AccessArea } from "@/services/member-access"

/** Null is everything in the business. A list is only those areas. */
export type AccessChoice = string[] | null
export type AccessMode = "voip" | "everything" | "choose"

export function AccessPicker({ areas, value, mode, onChange }: { areas: AccessArea[]; value: AccessChoice; mode: AccessMode; onChange: (mode: AccessMode, value: AccessChoice) => void }) {
    const modes: [AccessMode, string][] = [["voip", "VoIP Only"], ["everything", "Everything"], ["choose", "Choose"]]
    const chosen = value || []
    const pick = (next: AccessMode) => onChange(next, next === "everything" ? null : next === "voip" ? ["voip"] : value || ["voip"])
    return (
        <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">Access</legend>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Access">
                {modes.map(([key, label]) => (
                    <button key={key} type="button" role="radio" aria-checked={mode === key} onClick={() => pick(key)}
                        className={`h-9 rounded-xl border px-2 text-[13px] font-semibold ${mode === key ? "border-black bg-blue-600 text-white dark:border-white" : "border-gray-300 bg-white text-gray-900 dark:bg-black dark:text-gray-100"}`}>
                        {label}
                    </button>
                ))}
            </div>
            {mode === "choose" && (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                    {areas.map((area) => (
                        <label key={area.key} className="flex min-h-[28px] cursor-pointer items-center gap-2 text-[13px] font-medium text-gray-900 dark:text-gray-100">
                            <Checkbox checked={chosen.includes(area.key)} aria-label={area.name}
                                onCheckedChange={(on) => onChange("choose", areas.map((item) => item.key).filter((key) => (key === area.key ? !!on : chosen.includes(key))))} />
                            {area.name}
                        </label>
                    ))}
                </div>
            )}
        </fieldset>
    )
}
/** Which of the three choices a saved person is on. */
export const accessMode = (limited: boolean, areas: string[]): AccessMode => !limited ? "everything" : areas.length === 1 && areas[0] === "voip" ? "voip" : "choose"
export const accessText = (role: string, limited: boolean | undefined, areas: string[], names: AccessArea[]) => role === "OWNER" || role === "ADMINISTRATOR" || !limited ? "Everything" : areas.length === 1 && areas[0] === "voip" ? "VoIP Only" : areas.map((key) => names.find((item) => item.key === key)?.name || key).join(", ")
