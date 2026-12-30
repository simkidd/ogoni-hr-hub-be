export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  /** Only on paginated lists. */
  meta?: PageMeta;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  error: { code: string; details?: string[] };
  timestamp: string;
}

/** Return this from a service to send a list with `meta`. */
export class Paginated<T> {
  readonly meta: PageMeta;

  constructor(readonly items: T[], total: number, page: number, limit: number) {
    this.meta = { page, limit, total, totalPages: Math.ceil(total / limit) };
  }
}
