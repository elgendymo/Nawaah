import { Header } from '@/components/Header';
import ContactForm from './ContactForm';

export default function ContactPage() {
  return (
    <>
      <Header />
      <main className="container mx-auto px-4 py-8">
        <ContactForm />
      </main>
    </>
  );
}
