// Keep UUID filters below proxy URL limits and read past Data API row caps.
export const TASK_ID_BATCH_SIZE = 100;
const PAGE_SIZE = 500;

type Page<T> = { data: T[] | null; error: unknown };

export async function readAllTaskRows<T>(
  readPage: (from: number, to: number) => PromiseLike<Page<T>>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const result = await readPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (result.error) throw result.error;
    const page = result.data ?? [];
    if (!page.length) return rows;
    rows.push(...page);
  }
}

export async function readTaskRowsByIds<T>(
  ids: string[],
  readPage: (batch: string[], from: number, to: number) => PromiseLike<Page<T>>,
): Promise<T[]> {
  const rows: T[] = [];
  // Three bounded filters at a time avoids serial latency without flooding the API.
  for (let i = 0; i < ids.length; i += TASK_ID_BATCH_SIZE * 3) {
    const batches: string[][] = [];
    for (let j = i; j < Math.min(i + TASK_ID_BATCH_SIZE * 3, ids.length); j += TASK_ID_BATCH_SIZE) {
      batches.push(ids.slice(j, j + TASK_ID_BATCH_SIZE));
    }
    const results = await Promise.all(batches.map(batch =>
      readAllTaskRows((from, to) => readPage(batch, from, to))));
    for (const result of results) rows.push(...result);
  }
  return rows;
}