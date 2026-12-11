import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { CinematicIntro } from './CinematicIntro';
import { useIntroStore } from '@/lib/stores';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => <img {...props} alt={String(props.alt || '')} />,
}));

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockStudioFilm() {
      return <div data-testid="mock-studio-film" />;
    },
}));

describe('CinematicIntro', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('renders pre-rendered architectural brand film from Phase 01 and allows skipping and unmuting', () => {
    const onComplete = vi.fn();
    render(<CinematicIntro onComplete={onComplete} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const video = screen.getByTestId('estora-brand-film-video') as HTMLVideoElement;
    expect(video).toBeInTheDocument();
    expect(video.getAttribute('src')).toBe('/videos/estora-brand-film.mp4');
    expect(screen.getByText('EVERY LANDMARK STARTS WITH A VISION')).toBeInTheDocument();

    const soundBtn = screen.getByRole('button', { name: 'Unmute film audio' });
    fireEvent.click(soundBtn);
    expect(screen.getByRole('button', { name: 'Mute film audio' })).toBeInTheDocument();

    fireEvent.click(screen.getByText('Skip Intro'));
    expect(sessionStorage.getItem('estora_intro_seen')).toBe('1');
    expect(onComplete).toHaveBeenCalled();
  });

  it('re-opens when replay is requested via Zustand store', () => {
    sessionStorage.setItem('estora_intro_seen', '1');
    render(<CinematicIntro />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const before = useIntroStore.getState().replayRequested;
    act(() => {
      useIntroStore.getState().requestReplay();
    });
    expect(useIntroStore.getState().replayRequested).toBe(before + 1);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('estora-brand-film-video')).toBeInTheDocument();
  });
});
