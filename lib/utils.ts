import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Show a stored value such as IN_PROGRESS as In Progress. */
export function tidyLabel(value?: string | null): string {
  return (value || '').replace(/[_-]+/g, ' ').toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
}
