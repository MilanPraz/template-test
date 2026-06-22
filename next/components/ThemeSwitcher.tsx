"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50">
      <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-lg">
        <button
          onClick={() => setTheme("light")}
          className={`p-2 rounded-full transition ${
            theme === "light"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Sun className="h-4 w-4" />
        </button>

        <button
          onClick={() => setTheme("dark")}
          className={`p-2 rounded-full transition ${
            theme === "dark"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Moon className="h-4 w-4" />
        </button>

        <button
          onClick={() => setTheme("system")}
          className={`p-2 rounded-full transition ${
            theme === "system"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Monitor className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
