import { Request } from "express";

const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 500;

/** Reads `page` (from 0) and `size` from the query string, falling back to safe values. */
export const getPagination = (query: Request["query"]): { skip: number; limit: number } => {
  const size = parseInt(query.size as string, 10);
  const page = parseInt(query.page as string, 10);

  const limit = size > 0 ? Math.min(size, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
  return { skip: page > 0 ? page * limit : 0, limit };
};
