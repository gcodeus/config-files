/** Search the displayed managed catalog without changing its bindings or relations. */
function fold(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

export function filterManagedCatalog(catalog, query) {
  if (!catalog?.categories?.length) return null;
  const needle = fold(query.trim());
  if (!needle) return null;
  const categories = catalog.categories.flatMap((category) => {
    const categoryMatches = fold(category.label).includes(needle);
    const groups = (category.groups ?? []).flatMap((group) => {
      const groupMatches = categoryMatches || fold(group.label).includes(needle);
      const controls = groupMatches
        ? group.controls ?? []
        : (group.controls ?? []).filter((control) => fold(control.label).includes(needle));
      return controls.length ? [{ ...group, controls }] : [];
    });
    return groups.length ? [{ ...category, groups }] : [];
  });
  return categories.length ? { ...catalog, categories } : null;
}
