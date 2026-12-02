export const PAGE_SIZE = 10;

export const pageCountOf = (total: number) =>
  Math.max(1, Math.ceil(total / PAGE_SIZE));

export const clampPage = (page: number, pageCount: number) =>
  Math.min(Math.max(1, page), pageCount);

export const pageOf = <A>(items: ReadonlyArray<A>, page: number) =>
  items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
