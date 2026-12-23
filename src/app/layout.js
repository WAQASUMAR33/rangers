import React from 'react';
import { Plus_Jakarta_Sans } from 'next/font/google';
import ThemeRegistry from '@/components/ThemeRegistry';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-plus-jakarta',
});

export const metadata = {
  title: 'Rangers Public School & College – Management Ecosystem',
  description: 'Complete Full-Stack School Management Software developed by RAPIDTECHPRO for Rangers Public School & College.',
  icons: {
    icon: '/logos/rangers-logo.png',
    shortcut: '/logos/rangers-logo.png',
    apple: '/logos/rangers-logo.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body
        style={{
          margin: 0,
          fontFamily: `${plusJakartaSans.style.fontFamily}, "Inter", "Roboto", sans-serif`,
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        }}
      >
        <ThemeRegistry>{children}</ThemeRegistry>
      </body>
    </html>
  );
}
