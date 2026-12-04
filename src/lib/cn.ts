import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind classes, later ones win. */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
