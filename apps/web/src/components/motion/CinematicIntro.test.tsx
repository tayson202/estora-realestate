import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { CinematicIntro } from './CinematicIntro';
import { useIntroStore } from '@/lib/stores';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => <img {...props} alt={String(props.alt || '')} />,
}));

describe('CinematicIntro', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('renders restrained editorial architectural intro and allows skipping', () => {
    const onComplete = vi.fn();
    render(<CinematicIntro onComplete={onComplete} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('THE MASTERPIECE')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Skip Intro'));
    expect(sessionStorage.getItem('estora_intro_seen')).toBe('1');
    expect(onComplete).toHaveBeenCalled();
  });

  it('tracks replay trigger via Zustand store', () => {
    sessionStorage.setItem('estora_intro_seen', '1');
    render(<CinematicIntro />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const before = useIntroStore.getState().replayRequested;
    act(() => {
      useIntroStore.getState().requestReplay();
    });
    expect(useIntroStore.getState().replayRequested).toBe(before + 1);
  });
});
