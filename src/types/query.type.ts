/* eslint-disable @typescript-eslint/no-explicit-any */
export type QueryBase = {
  limit: number;
  page: number;
  [key: string]: any;
};

export type Pagination = {
  page: number;
  totalPages: number;
};