export async function json<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
