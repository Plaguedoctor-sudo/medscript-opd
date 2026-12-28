/** Allowlist guard for SQL table/column identifiers used by maintenance helpers. */

const SAFE_IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function assertSafeSqlIdentifier(value: unknown, label = 'identifier'): string {
  if (typeof value !== 'string' || !SAFE_IDENTIFIER.test(value)) {
    throw new Error(`UNSAFE_SQL_IDENTIFIER:${label}`);
  }
  return value;
}

export function assertSafeColumnTargets(
  targets: ReadonlyArray<{ table: string; columns?: readonly string[]; column?: string }>
): void {
  for (const target of targets) {
    assertSafeSqlIdentifier(target.table, 'table');
    if (target.column !== undefined) assertSafeSqlIdentifier(target.column, 'column');
    for (const column of target.columns ?? []) {
      assertSafeSqlIdentifier(column, 'column');
    }
  }
}
