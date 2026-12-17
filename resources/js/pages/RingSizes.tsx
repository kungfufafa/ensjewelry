import '../../css/ring-sizes.css';

import { useEffect, useId, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';

import { loadTracker, useAnalytics } from '../analytics/useAnalytics';
import PageHero from '../components/PageHero';
import {
    CardArt,
    MarkArt,
    NoRingArt,
    RingArt,
    RingOnPhoneArt,
    RulerArt,
    SizeArt,
    WrapArt,
} from '../components/RingSizeArt';
import RingSizer from '../components/RingSizer';
import { Arrow, SitePage } from '../components/SiteChrome';
import { circumferenceOf, matchSize, millimetres, parseMillimetres } from '../lib/ringSizes';
import type { RingSize } from '../lib/ringSizes';
import { newTab, whatsapp } from '../lib/site';
import type { Store } from '../lib/stores';

interface RingSizesProps {
    sizes: RingSize[];
    stores: Store[];
}

/** What the visitor has to measure: a ring that already fits, or only the finger. */
type Have = 'ring' | 'finger';

const answers = [
    { key: 'ring', label: 'Punya cincin', Art: RingArt },
    { key: 'finger', label: 'Belum punya', Art: NoRingArt },
] as const;

/**
 * The ring size finder (src/http/handlers/ring_sizes.rs). One question leads to one way of measuring: a ring that
 * fits is measured on the screen, a finger with a strip of paper. Both are worked out here in the browser against
 * the chart the server sends, and the chart itself is in the HTML for anyone who only wants to read it.
 *
 * The page shows rather than tells: each answer and each step is a drawing with a few words under it, and what a
 * visitor needs to know while measuring is said where they measure.
 *
 * There is no field for a ring's diameter read off a ruler: a millimetre across is three sizes, so it would give a
 * confident answer from a measurement that can't carry one.
 */
export default function RingSizesPage({ sizes, stores }: RingSizesProps) {
    useAnalytics();

    const [have, setHave] = useState<Have>('ring');
    const [sizing, setSizing] = useState(false);
    const [resetKey, setResetKey] = useState(0);
    // Each measurement is its own object, so the same number measured again still counts as new.
    const [measured, setMeasured] = useState<{ circumference: number }>();
    const result = useRef<HTMLElement>(null);
    const circumference = measured?.circumference;
    const match = circumference === undefined ? undefined : matchSize(sizes, circumference);

    // A result already in focus would not scroll back into view on its own.
    useEffect(() => {
        if (!measured) return;
        result.current?.focus({ preventScroll: true });
        result.current?.scrollIntoView({ block: 'nearest' });
    }, [measured]);

    /** A result belongs to the way it was measured, so the other answer resets stale input and errors. */
    function answer(key: Have) {
        setHave(key);
        setMeasured(undefined);
        setResetKey((count) => count + 1);
    }

    return (
        <SitePage stores={stores} place="ukuran cincin">
            <article className="ens-sizes">
                <PageHero crumbs={[{ label: 'Ukuran cincin' }]} title="Cek ukuran cincin dari rumah" />

                <div className="wrap ens-sizes__lead">
                    <img
                        className="ens-sizes__photo"
                        src="/ens/photos/wedding-bands.webp"
                        alt="Cincin berlian di jari dan sepasang cincin nikah di dalam kotaknya"
                        width={1000}
                        height={800}
                        fetchPriority="high"
                    />
                    <div className="ens-sizes__tool">
                        <section id="ukur" aria-labelledby="ukur-h">
                            <fieldset className="ens-sizes__answers">
                                <legend>
                                    <h2 id="ukur-h">Punya cincin yang sudah pas?</h2>
                                </legend>
                                <div>
                                    {answers.map(({ key, label, Art }) => (
                                        <label key={key}>
                                            <input
                                                type="radio"
                                                name="punya-cincin"
                                                checked={have === key}
                                                onChange={() => answer(key)}
                                            />
                                            <Art />
                                            {label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>

                            <div className="ens-sizes__panel" hidden={have !== 'ring'}>
                                <ol className="ens-sizes__steps">
                                    <li>
                                        <CardArt />
                                        Cocokkan kartu atau penggaris
                                    </li>
                                    <li>
                                        <RingOnPhoneArt />
                                        Taruh cincin di layar
                                    </li>
                                    <li>
                                        <SizeArt number={12} />
                                        Lihat ukurannya
                                    </li>
                                </ol>
                                <button
                                    type="button"
                                    className="btn btn--primary"
                                    data-track="size_start"
                                    data-track-label="Ukur di layar"
                                    onClick={() => setSizing(true)}
                                >
                                    Ukur di layar
                                    <Arrow />
                                </button>
                            </div>

                            <div className="ens-sizes__panel" hidden={have !== 'finger'}>
                                <ol className="ens-sizes__steps">
                                    <li>
                                        <WrapArt />
                                        Lilitkan kertas di pangkal jari
                                    </li>
                                    <li>
                                        <MarkArt />
                                        Tandai titik temunya
                                    </li>
                                    <li>
                                        <RulerArt />
                                        Ukur panjangnya
                                    </li>
                                </ol>
                                <PaperForm
                                    key={resetKey}
                                    onMeasured={(length) =>
                                        setMeasured(length === undefined ? undefined : { circumference: length })
                                    }
                                />
                                <a className="ens-sizes__note" href="/panduan/cara-mengukur-ukuran-cincin">
                                    Panduan lengkap mengukur jari
                                </a>
                            </div>
                        </section>

                        {circumference !== undefined && (
                            <section
                                ref={result}
                                id="hasil"
                                className="ens-sizes__result"
                                aria-labelledby="hasil-h"
                                tabIndex={-1}
                            >
                                <h2 id="hasil-h">Perkiraan ukuran cincin Anda</h2>
                                {match ? (
                                    <>
                                        <SizeArt number={match.size.number} />
                                        {match.roomier && (
                                            <p>
                                                Hasil ukur Anda sedikit di atas ukuran {match.size.number}. Kalau ragu
                                                atau cincinnya lebar, pilih {match.roomier.number}.
                                            </p>
                                        )}
                                        <ResultChat
                                            message={`Halo En's Collections, perkiraan ukuran cincin saya ${match.size.number}${
                                                match.roomier ? ` (atau ${match.roomier.number} untuk model lebar)` : ''
                                            } (keliling ${millimetres(circumference)} mm). Saya ingin konsultasi.`}
                                        />
                                        <p className="ens-sizes__note">
                                            Ini perkiraan. Ukuran pastinya dicek di store, dan resize gratis untuk semua
                                            perhiasan En's Collections.
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <p>
                                            Angka ini di luar tabel kami (keliling jari{' '}
                                            {millimetres(sizes[0]?.circumference ?? 0)}–
                                            {millimetres(sizes[sizes.length - 1]?.circumference ?? 0)} mm). Ukur sekali
                                            lagi, atau tanya kami.
                                        </p>
                                        <ResultChat
                                            message={`Halo En's Collections, saya ingin tanya ukuran cincin. Keliling jari saya ${millimetres(circumference)} mm.`}
                                        />
                                    </>
                                )}
                            </section>
                        )}
                    </div>
                </div>

                <section className="wrap ens-sizes__guide" aria-labelledby="tips-ukur-h">
                    <h2 id="tips-ukur-h">Tentang ukuran cincin di En's Collections</h2>
                    <p>
                        Nomor ukuran cincin di Indonesia umumnya mengikuti keliling bagian dalam cincin dalam milimeter:
                        ukuran {sizes[0]?.number ?? 4} hingga {sizes[sizes.length - 1]?.number ?? 30} mencakup keliling{' '}
                        {millimetres(sizes[0]?.circumference ?? 44)}–
                        {millimetres(sizes[sizes.length - 1]?.circumference ?? 70)} mm. Ukur jari saat suhu badan normal
                        di sore hari, pastikan cincin bisa melewati buku jari, dan pilih satu nomor lebih besar untuk
                        cincin model lebar.{' '}
                        <a href="/panduan/cara-mengukur-ukuran-cincin">Baca panduan lengkap mengukur jari</a> atau{' '}
                        <a href="/panduan">lihat semua panduan cincin</a>.
                    </p>
                </section>

                <section id="tabel" className="wrap ens-sizes__chart-wrap" aria-labelledby="tabel-h">
                    <h2 id="tabel-h">Tabel ukuran cincin</h2>
                    <details className="ens-sizes__chart">
                        <summary>
                            Lihat daftar ukuran {sizes[0]?.number ?? 4}–{sizes[sizes.length - 1]?.number ?? 30} dalam
                            milimeter
                        </summary>
                        <p>Keliling dan diameter diukur di bagian dalam cincin, dalam milimeter.</p>
                        <div className="ens-sizes__table-wrap">
                            <table className="ens-sizes__table">
                                <thead>
                                    <tr>
                                        <th scope="col">Ukuran</th>
                                        <th scope="col">Keliling (mm)</th>
                                        <th scope="col">Diameter (mm)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sizes.map((size) => (
                                        <tr key={size.number} aria-current={match?.size === size ? 'true' : undefined}>
                                            <th scope="row">{size.number}</th>
                                            <td>{millimetres(size.circumference)}</td>
                                            <td>{millimetres(size.diameter)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </details>
                </section>
            </article>

            {sizing && (
                <RingSizer
                    sizes={sizes}
                    onClose={() => setSizing(false)}
                    onNoCard={() => {
                        setSizing(false);
                        answer('finger');
                    }}
                    onMeasured={(diameter) => {
                        setMeasured({ circumference: circumferenceOf(diameter) });
                        setSizing(false);
                    }}
                />
            )}
        </SitePage>
    );
}

/** The length of the paper strip, which is the finger's circumference; nothing when what was typed is not one. */
function PaperForm({ onMeasured }: { onMeasured: (circumference: number | undefined) => void }) {
    const id = useId();
    const [text, setText] = useState('');
    const [error, setError] = useState('');

    function submit(event: SubmitEvent) {
        event.preventDefault();
        const value = parseMillimetres(text);
        // No finger is under 10 mm or over 200 mm around: catch cm entries or mistyped zeroes.
        const problem =
            value === undefined
                ? 'Isi angkanya dalam milimeter, misalnya 52.'
                : value < 10
                  ? 'Isi dalam milimeter, bukan sentimeter: 5,2 cm ditulis 52.'
                  : value > 200
                    ? 'Angka terlalu besar. Pastikan panjang kertas dalam milimeter, misalnya 52.'
                    : '';
        setError(problem);
        // An earlier result goes with a number that no longer stands.
        onMeasured(problem ? undefined : value);
        if (!problem) {
            void loadTracker().then(
                (tracker) => {
                    tracker.startAnalytics();
                    tracker.trackEvent('size_check', 'Cek ukuran (keliling jari)', 'ukur');
                },
                () => undefined,
            );
        }
    }

    return (
        <form className="ens-sizes__form" onSubmit={submit} noValidate>
            <label className="field" htmlFor={id}>
                Panjang kertas (mm)
                <input
                    id={id}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="mis. 52"
                    value={text}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onChange={(event) => {
                        setText(event.target.value);
                        if (error) setError('');
                    }}
                />
            </label>
            <button type="submit" className="btn btn--primary" data-track-ignore="">
                Cek ukuran
                <Arrow />
            </button>
            {error && (
                <p id={`${id}-error`} className="field__error" role="alert">
                    {error}
                </p>
            )}
        </form>
    );
}

function ResultChat({ message }: { message: string }) {
    return (
        <a
            {...newTab}
            className="btn btn--primary"
            href={whatsapp(message)}
            data-track="whatsapp_click"
            data-track-label="Chat WhatsApp (hasil ukuran cincin)"
        >
            Tanya lewat WhatsApp
            <Arrow />
        </a>
    );
}
