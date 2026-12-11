export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, 1 | -1>;
  search?: string;
}

export function parsePagination(
  query: Record<string, unknown>,
  allowedSortFields: readonly string[],
  defaultSortField = 'createdAt',
  defaultSortOrder: 'asc' | 'desc' = 'desc'
): ParsedPagination {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);

  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 100) : 20;
  const skip = (page - 1) * limit;

  const requestedSortBy = typeof query.sortBy === 'string' ? query.sortBy : defaultSortField;
  const sortField = allowedSortFields.includes(requestedSortBy)
    ? requestedSortBy
    : defaultSortField;
  const sortOrder: 1 | -1 =
    query.sortOrder === 'asc'
      ? 1
      : query.sortOrder === 'desc'
        ? -1
        : defaultSortOrder === 'asc'
          ? 1
          : -1;

  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim()
      : undefined;

  return {
    page,
    limit,
    skip,
    sort: { [sortField]: sortOrder },
    search
  };
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
