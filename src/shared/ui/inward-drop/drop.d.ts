export type Upload = (
  file: File,
  report: (percent: number) => void,
  signal: AbortSignal,
) => Promise<unknown>;
export interface Options {
  upload: Upload;
  onComplete?: (file: File) => void;
  onError?: (error: unknown) => void;
}
export declare function mountDrop(
  host: HTMLElement,
  options: Options,
): () => void;
export declare function postTo(url: string, field?: string): Upload;
