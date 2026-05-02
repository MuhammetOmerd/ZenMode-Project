"use client"

import { useEffect } from "react"
import { api } from "@/lib/api"
import { applyTheme, normalizeThemeMode, readStoredTheme } from "@/lib/theme"

export function ThemeSync() {
    useEffect(() => {
        let cancelled = false

        const syncThemeFromSettings = async () => {
            // Do not override an explicit local preference.
            if (readStoredTheme()) return
            try {
                const res = await api.get("/system/settings")
                if (cancelled) return
                applyTheme(normalizeThemeMode(res.data?.default_theme), true)
            } catch {
                // Theme bootstrap should never block UI.
            }
        }

        syncThemeFromSettings()

        const handleSettingsUpdate = (event: Event) => {
            const customEvent = event as CustomEvent
            const mode = normalizeThemeMode(customEvent.detail?.default_theme)
            if (!readStoredTheme()) {
                applyTheme(mode, true)
            }
        }

        window.addEventListener("system.settings_updated", handleSettingsUpdate)
        return () => {
            cancelled = true
            window.removeEventListener("system.settings_updated", handleSettingsUpdate)
        }
    }, [])

    return null
}
