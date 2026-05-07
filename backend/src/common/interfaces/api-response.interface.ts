export interface ApiSuccessResponse<T> {
  success: true;
  code: 0;
  message: 'OK';
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  code: string;
  message: string;
  details?: unknown;
  timestamp: string;
}

export interface PaginationPayload<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
