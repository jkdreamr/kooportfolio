/** "/about/" → "/about"; "" → "/". */
export function normalizePath(pathname: string) {
  return pathname.replace(/\/+$/, "") || "/";
}
