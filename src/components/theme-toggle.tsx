"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icon";

function currentTheme(): "light" | "dark" {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => setTheme(currentTheme()), []);

  function toggle() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("sage-theme", next);
    } catch {}
    setTheme(next);
  }

  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 font-semibold text-night-ink-2 hover:bg-night-2 hover:text-white"
    >
      <Icon name={dark ? "sun" : "moon"} />
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
