export function createWebIds({
  randomUUID,
  now = Date.now,
  random = Math.random,
}: {
  randomUUID?: () => string;
  now?: () => number;
  random?: () => number;
} = {}): () => string {
  let counter = 0;
  return () => {
    if (randomUUID !== undefined) return randomUUID();
    return `${now()}-${Math.floor(random() * 0x100000000).toString(36)}-${++counter}`;
  };
}
