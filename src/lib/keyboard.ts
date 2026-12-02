// Keeps the field you're typing in visible above the iPhone keyboard.
export function keepFocusedFieldVisible() {
  document.addEventListener("focusin", e => {
    const el = e.target as HTMLElement | null;
    if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 320);
  });
}
