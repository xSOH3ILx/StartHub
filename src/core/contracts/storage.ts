export interface StorageAdapter<T> {
  readonly key: string;
  get(options?: { strict?: boolean }): Promise<T>;
  set(value: T): Promise<T>;
  subscribe(listener: (newValue: T) => void): () => void;
  reset(): Promise<void>;
}
