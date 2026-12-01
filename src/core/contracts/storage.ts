export interface StorageAdapter<T> {
  readonly key: string;
  get(): Promise<T>;
  set(value: T): Promise<void>;
  subscribe(listener: (newValue: T) => void): () => void;
  reset(): Promise<void>;
}
