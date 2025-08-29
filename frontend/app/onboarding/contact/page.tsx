import ContactForm from './ContactForm';
import { Header } from '@/components/Header';

export default function ContactPage() {
  return (
    <>
      <Header />
      <main className="container mx-auto px-4 py-8">
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Contact details</h1>
            <p className="text-gray-600 text-sm">
              Used only for communication about your matches. No marketing. Optional phone helps organizers reach you faster.
            </p>
          </div>
          <ContactForm />
        </div>
      </main>
    </>
  );
}
