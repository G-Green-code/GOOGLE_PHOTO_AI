
export interface ProcessingState {
  isProcessing: boolean;
  status: string;
  error?: string;
}

export interface ImageState {
  main: string | null;
  donor: string | null;
  result: string | null;
}

export interface QuickAction {
  id: string;
  label: string;
  icon: string;
  prompt: string;
}
