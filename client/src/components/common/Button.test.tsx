import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './Button';

describe('Button component', () => {
  it('renders label and disables while loading', () => {
    render(<Button isLoading>Save Patient</Button>);
    const btn = screen.getByRole('button', { name: /save patient/i });
    expect(btn).toBeInTheDocument();
    expect(btn).toBeDisabled();
  });
});
