export type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;

const serverPath = './apiFetch.' + 'server';
const clientPath = './apiFetch.' + 'client';

export const apiFetch: Fetcher = async (path, init) => {
  if (typeof window === 'undefined') {
    const { apiFetchServer } = eval('require')(serverPath);
    return apiFetchServer(path, init);
  }
  const { apiFetchClient } = await import(clientPath);
  return apiFetchClient(path, init);
};

export const apiFetchServer: Fetcher = async (path, init) => {
  const { apiFetchServer } = eval('require')(serverPath);
  return apiFetchServer(path, init);
};

export const apiFetchClient: Fetcher = async (path, init) => {
  const { apiFetchClient } = await import(clientPath);
  return apiFetchClient(path, init);
};

export { json } from './apiFetch.helpers';

