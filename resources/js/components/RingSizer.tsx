import { useEffect, useRef, useState } from 'react';

import { circumferenceOf, diameterOf, matchSize } from '../lib/ringSizes';
import type { RingSize } from '../lib/ringSizes';

/** A bank card or an e-KTP held upright (ISO/IEC 7810 ID-1): its short side, its long side and its corners, in millimetres. */
const CARD_WIDTH = 53.98;
const CARD_HEIGHT = 85.6;
const CARD_CORNER = 3.18;
const STORAGE_KEY = 'ens_ring_scale';
/** The black line the card's left edge goes against, in pixels: thin, so a card still fits on a narrow phone. */
const GUIDE = 8;
/** No screen packs this many CSS pixels into a millimetre, so a drawn card this wide is wider than a real one. */
const DENSEST = 9;

interface RingSizerProps {
    sizes: RingSize[];
    /** The inner diameter the visitor settled on, in millimetres. */
    onMeasured: (diameter: number) => void;
    /** The visitor has no card to set the scale with. */
    onNoCard: () => void;
    onClose: () => void;
}

/**
 * Measures a ring laid on the screen, full screen so nothing scrolls or sits under the ring. A browser can't tell
 * how large its pixels are, so the visitor first matches a drawn card to a real one; that scale is kept on the
 * device for the next visit.
 *
 * Both steps start from a state that is plainly wrong and move one way to a point the eye can judge: the drawn
 * card starts wider than any card and shrinks until no colour shows beside the real one, and the circle starts
 * smaller than any ring and grows until no gap shows inside it. Started near the middle, either could pass for
 * right without being touched.
 */
export default function RingSizer({ sizes, onMeasured, onNoCard, onClose }: RingSizerProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const smallest = tenth(diameterOf(sizes[0]?.circumference ?? 44));
    const largest = tenth(diameterOf(sizes[sizes.length - 1]?.circumference ?? 70));
    // Mounted by a tap, so the window is there to measure.
    const [widest, setWidest] = useState(widestCard);
    const [dragged, setDragged] = useState(widest);
    // A phone turned upright after the sizer opened is narrower than the card was first drawn.
    const cardWidth = Math.min(dragged, widest);
    const [scale, setScale] = useState(savedScale);
    const [diameter, setDiameter] = useState(smallest);
    const zoomed = useZoomed();
    const match = matchSize(sizes, circumferenceOf(diameter));

    useEffect(() => {
        dialog.current?.showModal();
        document.documentElement.style.overflow = 'hidden';

        return () => {
            document.documentElement.style.overflow = '';
        };
    }, []);

    useEffect(() => {
        const fit = () => setWidest(widestCard());
        window.addEventListener('resize', fit);

        return () => window.removeEventListener('resize', fit);
    }, []);

    function keepScale() {
        const next = cardWidth / CARD_WIDTH;
        saveScale(next);
        setScale(next);
    }

    function matchCardAgain() {
        setDragged(widest);
        setScale(undefined);
    }

    return (
        <dialog ref={dialog} className="ens-sizer" aria-labelledby="sizer-h" onClose={onClose}>
            <div className="ens-sizer__head">
                <h2 id="sizer-h">{scale ? 'Ukur cincin' : 'Cocokkan dengan kartu'}</h2>
                <button type="button" className="ens-link-button" onClick={() => dialog.current?.close()}>
                    Tutup
                </button>
            </div>
            <p className="ens-sizer__rotate">Putar HP ke posisi tegak untuk mengukur.</p>

            {scale ? (
                <>
                    <div className="ens-sizer__stage" aria-hidden="true">
                        <div
                            className="ens-sizer__disc"
                            style={{ width: diameter * scale, height: diameter * scale }}
                        />
                    </div>
                    <div className="ens-sizer__controls">
                        <p>
                            Taruh cincin di lingkaran, lihat lurus ke layar. Besarkan sampai celah di dalam cincin
                            hilang.
                        </p>
                        {zoomed && <ZoomWarning />}
                        <p className="ens-sizer__reading">Ukuran {match?.size.number}</p>
                        <Slider
                            label="lingkaran"
                            value={diameter}
                            min={smallest}
                            max={largest}
                            step={0.1}
                            onChange={setDiameter}
                        />
                        <button
                            type="button"
                            className="btn btn--primary"
                            disabled={zoomed}
                            data-track="size_check"
                            data-track-label="Cek ukuran (cincin di layar)"
                            onClick={() => onMeasured(diameter)}
                        >
                            Pakai ukuran ini
                        </button>
                        <button type="button" className="ens-link-button" onClick={matchCardAgain}>
                            Ulangi dengan kartu
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <div className="ens-sizer__stage ens-sizer__stage--card" style={{ borderLeftWidth: GUIDE }}>
                        <div
                            className="ens-sizer__card"
                            style={{
                                width: cardWidth,
                                height: (cardWidth * CARD_HEIGHT) / CARD_WIDTH,
                                borderRadius: (cardWidth * CARD_CORNER) / CARD_WIDTH,
                            }}
                        >
                            <strong>Tempel kartu ATM atau KTP di sini</strong>
                            Kartu berdiri, tepi kirinya rapat ke garis hitam.
                        </div>
                    </div>
                    <div className="ens-sizer__controls">
                        <p>Kecilkan kotak sampai warna oranye di kanan kartu tepat hilang.</p>
                        {zoomed && <ZoomWarning />}
                        <Slider
                            label="kotak"
                            value={cardWidth}
                            min={120}
                            max={widest}
                            step={0.5}
                            onChange={setDragged}
                        />
                        <button
                            type="button"
                            className="btn btn--primary"
                            disabled={zoomed || cardWidth >= widest}
                            data-track="size_scale"
                            data-track-label="Kartu dicocokkan"
                            onClick={keepScale}
                        >
                            Sudah pas dengan kartu
                        </button>
                        <p className="ens-sizer__note">Kartu tidak difoto. Cukup sekali di perangkat ini.</p>
                        <button type="button" className="ens-link-button" onClick={onNoCard}>
                            Tidak ada kartu? Ukur jari dengan kertas
                        </button>
                    </div>
                </>
            )}
        </dialog>
    );
}

interface SliderProps {
    /** What the slider resizes, as it reads in "Kecilkan lingkaran". */
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (value: number) => void;
}

/** A slider with a − and a + beside it: one step at a time, finer than a thumb can drag. */
function Slider({ label, value, min, max, step, onChange }: SliderProps) {
    const move = (by: number) => onChange(Math.min(max, Math.max(min, Number((value + by).toFixed(2)))));

    return (
        <div className="ens-sizer__slider">
            <button type="button" aria-label={`Kecilkan ${label}`} onClick={() => move(-step)}>
                −
            </button>
            <input
                type="range"
                aria-label={`Ukuran ${label}`}
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(event) => onChange(Number(event.target.value))}
            />
            <button type="button" aria-label={`Besarkan ${label}`} onClick={() => move(step)}>
                +
            </button>
        </div>
    );
}

function ZoomWarning() {
    return (
        <p className="ens-sizer__warning" role="status">
            Layar sedang diperbesar. Cubit dengan dua jari untuk mengecilkan.
        </p>
    );
}

/** The drawn card at its widest: as wide as the screen lets it be, and no wider than a card on the densest screen. */
function widestCard() {
    return Math.min(window.innerWidth - GUIDE, Math.round(CARD_WIDTH * DENSEST));
}

function tenth(value: number) {
    return Math.round(value * 10) / 10;
}

/** A pinch-zoomed page draws everything larger than the scale says, so the measurement would be off. */
function useZoomed() {
    const [zoomed, setZoomed] = useState(false);

    useEffect(() => {
        const viewport = window.visualViewport;
        if (!viewport) return;
        const check = () => setZoomed(Math.abs(viewport.scale - 1) > 0.01);
        check();
        viewport.addEventListener('resize', check);

        return () => viewport.removeEventListener('resize', check);
    }, []);

    return zoomed;
}

/** Pixels per millimetre as set on this device. Browser zoom changes it, so a scale holds only at the zoom it was set at. */
function savedScale(): number | undefined {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as {
            scale?: unknown;
            dpr?: unknown;
        } | null;
        const usable = typeof saved?.scale === 'number' && saved.scale > 1 && saved.dpr === window.devicePixelRatio;

        return usable ? (saved.scale as number) : undefined;
    } catch {
        return undefined;
    }
}

function saveScale(scale: number) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ scale, dpr: window.devicePixelRatio }));
    } catch {
        // Without storage the scale lasts for this visit only.
    }
}
