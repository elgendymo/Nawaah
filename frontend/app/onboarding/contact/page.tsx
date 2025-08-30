import { AppShell } from '@/components/layout/AppShell';
import ContactForm from './ContactForm';
import { ErrorBoundary } from '@/ui/ErrorBoundary';

export default function ContactPage() {
  return (
    <AppShell>
      <ErrorBoundary>
        <ContactForm />
      </ErrorBoundary>
    </AppShell>
  );
}
