export function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Kebab-case a display name for use in URLs / slugs. */
export function kebab(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
