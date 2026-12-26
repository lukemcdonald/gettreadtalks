const pluralRules = new Intl.PluralRules('en-US');

export function pluralize(
  count: number,
  singular: string,
  plural: string
): string {
  const rule = pluralRules.select(count);
  return rule === 'one' ? singular : plural;
}
