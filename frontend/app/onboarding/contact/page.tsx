import { Header } from '@/components/Header';
import ContactForm from './ContactForm';

export default function ContactPage() {
  return (
    <>
      <Header />
      <main>
        <ContactForm />
      </main>
      <footer className="text-center text-sm text-gray-500 py-4">
        © Nawaah
      </footer>
    </>
  );
}
