import './globals.css';
import Nav from '@/components/Nav';

export const metadata = {
  title: 'CarBook.club: Buy together. Save more.',
  description: 'Join a group of buyers who want the same car brand in your city. Dealers compete to give your group the best price.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;700&display=swap" />
      </head>
      <body>
        <Nav />
        <main>{children}</main>
        <div className="footer wrap">© CarBook.club · Free for buyers · Your phone number is never shared with dealers.</div>
      </body>
    </html>
  );
}
