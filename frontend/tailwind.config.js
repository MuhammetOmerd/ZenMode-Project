/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
        './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
        './src/components/**/*.{js,ts,jsx,tsx,mdx}',
        './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    ],
    safelist: [
        { pattern: /bg-(emerald|amber|red|slate|violet)-500\/(10|20|30|40|50)/ },
        { pattern: /border-(emerald|amber|red|slate|violet)-500\/(20|30|40|50)/ },
        { pattern: /text-(violet|purple)-(300|400|500|600)/ },
        { pattern: /bg-violet-(50|100|500|600|700|900)\/(10|20)/ },
        'text-emerald-300', 'text-emerald-400',
        'text-amber-200', 'text-amber-300', 'text-amber-400',
        'text-red-400', 'text-red-500',
        'text-slate-400', 'text-slate-500',
        'bg-slate-800',
        // Violet active/hover states used in sidebar
        'bg-violet-50', 'text-violet-700',
        'dark:bg-violet-500/10', 'dark:text-violet-400',
        'text-violet-600', 'dark:text-violet-400',
    ],
    theme: {
        extend: {
            colors: {
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                primary: {
                    DEFAULT: "hsl(var(--primary))",
                    foreground: "hsl(var(--primary-foreground))",
                },
                secondary: {
                    DEFAULT: "hsl(var(--secondary))",
                    foreground: "hsl(var(--secondary-foreground))",
                },
                destructive: {
                    DEFAULT: "hsl(var(--destructive))",
                    foreground: "hsl(var(--destructive-foreground))",
                },
                muted: {
                    DEFAULT: "hsl(var(--muted))",
                    foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                    DEFAULT: "hsl(var(--accent))",
                    foreground: "hsl(var(--accent-foreground))",
                },
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
            },
            transitionTimingFunction: {
                'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
                'bounce': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
            },
            transitionDuration: {
                '250': '250ms',
            },
            animation: {
                'fade-in': 'fadeIn 0.2s ease-out forwards',
                'fade-out': 'fadeOut 0.15s ease-in forwards',
                'scale-in': 'scaleIn 0.2s ease-out forwards',
                'dropdown-in': 'dropdownIn 0.15s ease-out forwards',
                'slide-down': 'slideDown 0.25s ease-out forwards',
            },
            keyframes: {
                fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
                fadeOut: { from: { opacity: '1' }, to: { opacity: '0' } },
                scaleIn: { from: { opacity: '0', transform: 'scale(0.95)' }, to: { opacity: '1', transform: 'scale(1)' } },
                dropdownIn: { from: { opacity: '0', transform: 'translateY(-6px) scale(0.97)' }, to: { opacity: '1', transform: 'translateY(0) scale(1)' } },
                slideDown: { from: { opacity: '0', maxHeight: '0' }, to: { opacity: '1', maxHeight: '500px' } },
            },
        },
    },
    plugins: [],
}
