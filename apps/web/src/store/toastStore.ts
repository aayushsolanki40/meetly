import { create } from 'zustand';

export interface Toast {
  id: number;
  message: string;
  /** Optional secondary line (e.g. chat message preview). */
  detail?: string;
  durationMs: number;
}

interface ToastState {
  toasts: Toast[];
  show(message: string, options?: { detail?: string; durationMs?: number }): number;
  dismiss(id: number): void;
}

let seq = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  show(message, options) {
    const id = ++seq;
    const toast: Toast = {
      id,
      message,
      detail: options?.detail,
      durationMs: options?.durationMs ?? 4000,
    };
    set({ toasts: [...get().toasts.slice(-3), toast] });
    setTimeout(() => get().dismiss(id), toast.durationMs);
    return id;
  },
  dismiss(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));

export const toast = (message: string, options?: { detail?: string; durationMs?: number }) =>
  useToastStore.getState().show(message, options);
