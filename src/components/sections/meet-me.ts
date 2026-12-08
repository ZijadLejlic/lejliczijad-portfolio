// "Meet me" copy and the feature flag (P1.HOME.03). US English, first person (AGENTS.md §7).
import { isYoutubeId } from '@/components/media/lite-youtube';

export const MEET_ME = {
  modalId: 'meet-me',
  label: 'Meet me',
  title: 'Hi, I’m Zijad',
  description: 'A short intro: who I am, what I build and how we would work together.',
  videoTitle: 'Zijad Lejlić: intro video',
} as const;

/** The button and the modal exist only when a valid intro video ID is configured. */
export function meetMeEnabled(youtubeId: string | undefined): boolean {
  return youtubeId !== undefined && isYoutubeId(youtubeId);
}
