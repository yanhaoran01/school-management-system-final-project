import { PaginationPayload } from '@/common/interfaces/api-response.interface';

export function buildPagePayload<T>(
  items: T[],
  page: number,
  pageSize: number,
  total: number,
): PaginationPayload<T> {
  return {
    items,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
