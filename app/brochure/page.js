import {Bg} from '../../lib/ui';
import Flipbook from './Flipbook';

export const metadata = {title: 'Brochure'};

/* public/assets/brochure/page-01.jpg … page-33.jpg, rendered from the PDF below */
const PAGES = 33;
const PDF = '/assets/brochure/LT-Innovation-Campus-Brochure.pdf';

export default function Page() {
  return (
    <>
      <Bg cls="dim" k="facade" />
      <Flipbook pages={PAGES} pdf={PDF} />
    </>
  );
}
