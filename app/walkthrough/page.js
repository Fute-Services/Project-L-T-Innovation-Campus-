import Link from 'next/link';
import {Bg, CloseIcon, Foot} from '../../lib/ui';
import {WALKTHROUGH_VIDEO} from '../../lib/data';
import Film from './Film';

export const metadata = {title: 'Walkthrough'};

export default function Page() {
  return (
    <>
      <Bg cls="dim" k="facade" />
      <section className="sheet film" aria-label="Walkthrough">
        <Film src={WALKTHROUGH_VIDEO} />
        <Link className="close" href="/home" aria-label="Close">{CloseIcon}</Link>
      </section>
      <Foot meta="Walkthrough" />
    </>
  );
}
