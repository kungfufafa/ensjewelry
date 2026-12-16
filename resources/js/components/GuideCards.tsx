import '../../css/news.css';

import { guidePath, guidePhoto } from '../lib/guides';
import type { GuideCard } from '../lib/guides';
import { responsivePhoto } from '../lib/site';

/** The buyer's guides as cards in the post cards' look: a photograph, the guide's title and one line about it. */
export default function GuideCards({
    guides,
    heading: Heading = 'h2',
}: {
    guides: GuideCard[];
    heading?: 'h2' | 'h3';
}) {
    return (
        <ul className="ens-news">
            {guides.map((guide) => {
                const photo = guidePhoto(guide);

                return (
                    <li key={guide.slug} className="ens-news__card">
                        <img
                            className="ens-news__cover"
                            {...responsivePhoto(
                                photo.source,
                                800,
                                450,
                                '(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px',
                            )}
                            style={photo.position ? { objectPosition: photo.position } : undefined}
                            alt=""
                            loading="lazy"
                            decoding="async"
                        />
                        <Heading className="ens-news__title">
                            <a href={guidePath(guide)}>{guide.title}</a>
                        </Heading>
                        <p className="ens-news__excerpt">{guide.description}</p>
                    </li>
                );
            })}
        </ul>
    );
}
