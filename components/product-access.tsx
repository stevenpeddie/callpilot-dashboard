"use client"

import { useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { profileService } from "@/services/profile-service"
import type { AccessArea } from "@/services/member-access"

interface Person { uid: string; role: string; areas?: string[]; user: { first_name?: string; last_name?: string; email: string } }
/** The list after one tick, in the products' own order. */
export const withArea = (areas: AccessArea[], now: string[], key: string, on: boolean) => areas.map((item) => item.key).filter((item) => (item === key ? on : now.includes(item)))
const nameOf = (person: Person) => [person.user.first_name, person.user.last_name].filter(Boolean).join(" ") || person.user.email

/** Every product down the side, every staff member across the top. A tick saves at once. */
export function ProductAccess({ areas, people, onSaved }: { areas: AccessArea[]; people: Person[]; onSaved: () => Promise<unknown> | void }) {
    const [saving, setSaving] = useState<Record<string, string[]>>({})
    const [message, setMessage] = useState("")
    const staff = people.filter((person) => person.role !== "OWNER" && person.role !== "ADMINISTRATOR")
    if (!areas.length || !staff.length) return null
    const change = async (person: Person, area: AccessArea, on: boolean) => {
        const next = withArea(areas, person.areas || [], area.key, on)
        setSaving((now) => ({ ...now, [person.uid]: next }))
        setMessage("")
        try {
            await profileService.updateOrganizationUser(person.uid, { role: "STAFF", access: next })
            await onSaved()
            setMessage(`${nameOf(person)}: ${area.name} ${on ? "on" : "off"}`)
        } catch {
            setMessage(`${nameOf(person)}: not saved. Try again.`)
        } finally {
            setSaving((now) => { const rest = { ...now }; delete rest[person.uid]; return rest })
        }
    }
    return (
        <section className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-black" aria-labelledby="product-access">
            <header className="flex min-h-[52px] flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
                <h2 id="product-access" className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">Product Access</h2>
                <span role="status" className="text-[13px] font-medium text-gray-900 dark:text-gray-100">{message}</span>
            </header>
            <div className="overflow-x-auto">
                <table className="w-full text-[13px] text-gray-900 dark:text-gray-100">
                    <thead>
                        <tr className="border-b border-gray-200 dark:border-gray-800">
                            <th scope="col" className="sticky left-0 z-10 bg-white px-4 py-3 text-left font-semibold dark:bg-black">Product</th>
                            {staff.map((person) => <th key={person.uid} scope="col" className="min-w-[96px] px-3 py-3 text-center font-semibold">{nameOf(person)}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {areas.map((area) => (
                            <tr key={area.key} className="border-b border-gray-100 last:border-0 dark:border-gray-800">
                                <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white px-4 py-2.5 text-left font-medium dark:bg-black">{area.name}</th>
                                {staff.map((person) => (
                                    <td key={person.uid} className="px-3 py-2.5 text-center">
                                        <Checkbox className="h-5 w-5 align-middle" aria-label={`${nameOf(person)}: ${area.name}`} disabled={!!saving[person.uid]}
                                            checked={(saving[person.uid] || person.areas || []).includes(area.key)} onCheckedChange={(on) => void change(person, area, !!on)} />
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    )
}
