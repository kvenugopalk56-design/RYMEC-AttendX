import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SixCharCodeInput } from '../components/attendance/SixCharCodeInput';

describe('SixCharCodeInput', () => {
  const baseSession = {
    id: 'sess-1',
    subject: { id: 'sub-1', code: '22CS501', name: 'Machine Learning' },
    section: { name: 'CSE-5A' },
    facultyName: 'Dr. Ananya Rao',
    room: 'AB-304',
    status: 'VERIFICATION_OPEN',
    codeWindowOpen: true,
    activeCodeExpiresAt: new Date(Date.now() + 60000).toISOString(),
    myRequest: null,
  };

  it('renders 6 uppercase alphanumeric code cells and supports paste', () => {
    render(<SixCharCodeInput session={baseSession} studentUsn="3VC24CS001" onSubmitted={vi.fn()} />);
    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(6);

    fireEvent.paste(inputs[0], {
      clipboardData: { getData: () => 'k7m2q9' },
    });

    expect((inputs[0] as HTMLInputElement).value).toBe('K');
    expect((inputs[5] as HTMLInputElement).value).toBe('9');
  });

  it('shows waiting-for-faculty-approval screen when request is PENDING', () => {
    render(
      <SixCharCodeInput
        session={{
          ...baseSession,
          myRequest: {
            id: 'req-1',
            status: 'PENDING',
            submittedAt: new Date().toISOString(),
          },
        }}
        onSubmitted={vi.fn()}
      />
    );
    expect(screen.getByText(/Waiting for Faculty Physical Approval/i)).toBeInTheDocument();
  });
});
