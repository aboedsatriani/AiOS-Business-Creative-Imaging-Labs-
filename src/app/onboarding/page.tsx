'use client';

import React from 'react';
import { DiagnosticOnboardingClient } from '../../components/onboarding/DiagnosticOnboardingClient';

export default function OnboardingPage({
  onCompleted,
}: {
  onCompleted?: (redirectTo: string) => void;
}) {
  return <DiagnosticOnboardingClient onCompleted={onCompleted} />;
}
