export const toKebabCase = (str: string) => {
  if (!str) return str;
  return str
    .replace(/\s+/g, "-")
    .replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`)
    .replace(/^-/, "");
};
