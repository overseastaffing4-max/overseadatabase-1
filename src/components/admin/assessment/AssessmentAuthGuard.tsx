// src/components/admin/assessment/AssessmentAuthGuard.tsx
import React from 'react';
import { RegisterPinGuard } from '../RegisterPinGuard';

interface AssessmentAuthGuardProps {
  children: React.ReactNode;
}

export function AssessmentAuthGuard({ children }: AssessmentAuthGuardProps) {
  return <RegisterPinGuard>{children}</RegisterPinGuard>;
}

export default AssessmentAuthGuard;
