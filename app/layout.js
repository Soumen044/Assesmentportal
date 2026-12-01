import { Manrope, Sora } from 'next/font/google';
import './globals.css';
import 'katex/dist/katex.min.css';
import BrandHeader from '../components/BrandHeader';

const bodyFont = Manrope({
  subsets: ['latin'],
  variable: '--font-body'
});

const displayFont = Sora({
  subsets: ['latin'],
  variable: '--font-display'
});

export const metadata = {
  title: 'NSIC TSC Howrah — E-Assessment Portal',
  description: 'NSIC Technical Services Centre, Japangate, Balitikuri, Howrah - 711113',
  icons: {
    icon: '/logo0300.png',
    shortcut: '/logo0300.png',
    apple: '/logo0300.png'
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${displayFont.variable}`}>
        <BrandHeader />
        {children}
      </body>
    </html>
  );
}
