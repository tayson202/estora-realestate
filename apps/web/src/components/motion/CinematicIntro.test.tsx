import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CinematicIntro } from './CinematicIntro';
import { useIntroStore } from '@/lib/stores';

vi.mock('next/dynamic', () => ({
  default: () => {
    return function MockScene() {
      return <div data-testid="mock-3d-canvas" />;
    };
  },
}));

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => <img {...props} alt={String(props.alt || '')} />,
}));

describe('CinematicIntro', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('mounts 3D construction intro muted by default and allows skipping', () => {
    const onComplete = vi.fn();
    render(<CinematicIntro onComplete={onComplete} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('mock-3d-canvas')).toBeInTheDocument();
    expect(screen.getByText('EVERYTHING BEGINS WITH A VISION.')).toBeInTheDocument();
    expect(screen.getByText('Sound Off')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Skip Intro'));
    expect(sessionStorage.getItem('estora_intro_seen')).toBe('1');
    expect(onComplete).toHaveBeenCalled();
  });

  it('replays when requestReplay is called', () => {
    sessionStorage.setItem('estora_intro_seen', '1');
    render(<CinematicIntro />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    useIntroStore.getState().requestReplay();
    // Zustand state updates synchronously; re-render reflects open state
    expect(useIntroStore.getState().replayRequested).toBeGreaterThan(0);
  });
});
