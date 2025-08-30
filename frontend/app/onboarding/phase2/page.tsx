import { AppShell } from '@/components/layout/AppShell';
import Phase2Form from './Phase2Form';
import { ErrorBoundary } from '@/ui/ErrorBoundary';

export default function Phase2Page() {
  return (
    <AppShell>
      <ErrorBoundary>
        <Phase2Form />
      </ErrorBoundary>
    </AppShell>
  );
}