export default {
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                command: {
                    950: "#07090d",
                    900: "#0b1018",
                    800: "#111827",
                    700: "#1c2634",
                    line: "rgba(148, 163, 184, 0.2)"
                },
                signal: {
                    cyan: "#40d9ff",
                    blue: "#6ea8ff",
                    green: "#67e8a5",
                    amber: "#f4c15d",
                    red: "#ff6b6b"
                }
            },
            boxShadow: {
                panel: "0 18px 50px rgba(0, 0, 0, 0.36)"
            },
            fontFamily: {
                sans: [
                    "Inter",
                    "ui-sans-serif",
                    "system-ui",
                    "-apple-system",
                    "BlinkMacSystemFont",
                    "Segoe UI",
                    "sans-serif"
                ],
                mono: ["JetBrains Mono", "SFMono-Regular", "Consolas", "monospace"]
            }
        }
    },
    plugins: []
};
