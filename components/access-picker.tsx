"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { withArea } from "@/components/product-access"
import type { AccessArea } from "@/services/member-access"

/** The products a staff member opens. Only owners and administrators have the full dashboard. */
export type AccessChoice = string[]

export function AccessPicker({ areas, value, onChange }: { areas: AccessArea[]; value: AccessChoice; onChange: (value: AccessChoice) => void }) {
    return (
        <fieldset>
            <legend className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">Products</legend>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                {areas.map((area) => (
                    <label key={area.key} className="flex min-h-[28px] cursor-pointer items-center gap-2 text-[13px] font-medium text-gray-900 dark:text-gray-100">
                        <Checkbox checked={value.includes(area.key)} aria-label={area.name} onCheckedChange={(on) => onChange(withArea(areas, value, area.key, !!on))} />
                        {area.name}
                    </label>
                ))}
            </div>
        </fieldset>
    )
}
export const accessText = (role: string, limited: boolean | undefined, areas: string[], names: AccessArea[]) => role === "OWNER" || role === "ADMINISTRATOR" ? "Full Dashboard" : !limited ? "Everything" : areas.map((key) => names.find((item) => item.key === key)?.name || key).join(", ") || "None"
