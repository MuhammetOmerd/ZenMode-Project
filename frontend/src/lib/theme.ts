export type ThemeMode = "light" | "dark" | "system"

export const THEME_STORAGE_KEY = "zenteam-theme"

const isThemeMode = (value: unknown): value is ThemeMode =>
    value === "light" || value === "dark" || value === "system"

export const readStoredTheme = (): ThemeMode | null => {
    if (typeof window === "undefined") return null
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return isThemeMode(stored) ? stored : null
}

export const normalizeThemeMode = (value: unknown): ThemeMode => {
    return isThemeMode(value) ? value : "light"
}

export const applyTheme = (mode: ThemeMode, persist = true): void => {
    if (typeof window === "undefined") return
    if (persist) {
        localStorage.setItem(THEME_STORAGE_KEY, mode)
    }
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    const isDark = mode === "dark" || (mode === "system" && prefersDark)
    document.documentElement.classList.toggle("dark", isDark)
}
