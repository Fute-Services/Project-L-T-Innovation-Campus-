import './globals.css';
import Shell from '../lib/Shell';

export const metadata = {
  title: {template: '%s · L&T Innovation Campus, Powai', default: 'L&T Innovation Campus, Powai'},
  icons: {icon: '/assets/img/logo-lt-realty.webp'}
};
export const viewport = {width: 'device-width', initialScale: 1, viewportFit: 'cover'};

const RELOAD_TO_INTRO = `try{var n=performance.getEntriesByType('navigation')[0];if(n&&n.type==='reload'&&location.pathname!=='/')location.replace('/')}catch(e){}`;

export default function RootLayout({children}) {
  return (
    <html lang="en">
      <head>
        {/* Reloading any inner page restarts the experience from the intro. Runs before first paint, so the page never flashes. */}
        <script dangerouslySetInnerHTML={{__html: RELOAD_TO_INTRO}} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@200;300;400;500;600&family=DM+Mono:wght@400&display=swap" />
      </head>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
