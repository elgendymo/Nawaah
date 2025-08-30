import { AppShell } from '@/components/layout/AppShell';
import Phase1Form from './Phase1Form';
import { ErrorBoundary } from '@/ui/ErrorBoundary';

export default function Phase1Page() {
  return (
    <AppShell>
      <ErrorBoundary>
        <Phase1Form />
      </ErrorBoundary>
    </AppShell>
  );
}