import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

import { circumferenceOf, diameterOf, matchSize, millimetres } from '../lib/ringSizes';
import type { RingSize } from '../lib/ringSizes';
import { Arrow } from './SiteChrome';

/** A bank card or an e-KTP (ISO/IEC 7810 ID-1): its short side, its long side and its corners, in millimetres. */
const CARD_SHORT = 53.98;
const CARD_LONG = 85.6;
const CARD_CORNER = 3.18;
const STORAGE_KEY = 'ens_ring_scale';

type CalibrationMode = 'card' | 'ruler';

interface StageSize {
    width: number;
    height: number;
}

interface CalibrationSpec {
    isWide: boolean;
    trackWidth: number;
    padLeft: number;
    padRight: number;
    refMm: number;
    minPx: number;
    maxPx: number;
    aspect: number;
}

interface CalibrationState {
    key: string;
    width: number | null;
    calibrated: boolean;
}

interface RingSizerProps {
    sizes: RingSize[];
    /** The inner diameter the visitor settled on, in millimetres. */
    onMeasured: (diameter: number) => void;
    /** The visitor has no card or ruler to set the scale with. */
    onNoCard: () => void;
    onClose: () => void;
}

/**
 * Measures a ring laid on the screen, full screen so nothing scrolls or sits under the ring. A browser can't tell
 * how large its pixels are, so the visitor first matches a drawn card or ruler on screen; that scale is kept on the
 * device for the next visit.
 *
 * Both steps start from a state that is plainly wrong and move toward a point the eye can judge: the reference
 * shape starts wide and shrinks to match the real card or ruler, and the circle starts small and grows to fill the
 * ring.
 */
export default function RingSizer({ sizes, onMeasured, onNoCard, onClose }: RingSizerProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{ pointerId: number; clientX: number; startWidth: number } | null>(null);
    const smallest = tenth(diameterOf(sizes[0]?.circumference ?? 44));
    const largest = tenth(diameterOf(sizes[sizes.length - 1]?.circumference ?? 70));

    const [stageSize, setStageSize] = useState<StageSize>(() => ({
        width: window.innerWidth,
        height: Math.max(220, window.innerHeight - 360),
    }));
    const [mode, setMode] = useState<CalibrationMode>('card');
    const [cal, setCal] = useState<CalibrationState>({ key: '', width: null, calibrated: false });
    const [scale, setScale] = useState(savedScale);
    const [diameter, setDiameter] = useState(smallest);
    const zoomed = useZoomed();
    const match = matchSize(sizes, circumferenceOf(diameter));

    const calibrating = scale === undefined;
    const spec = calibrationSpec(mode, stageSize);
    const specKey = `${mode}:${spec.isWide ? 'wide' : 'narrow'}`;
    const activeCal = cal.key === specKey ? cal : { key: specKey, width: null, calibrated: false };
    const widthPx = clampNumber(activeCal.width ?? spec.maxPx, spec.minPx, spec.maxPx);

    useEffect(() => {
        dialog.current?.showModal();
        document.documentElement.style.overflow = 'hidden';

        return () => {
            document.documentElement.style.overflow = '';
        };
    }, []);

    useEffect(() => {
        if (!calibrating) return;
        const stage = stageRef.current;
        if (!stage) return;

        const update = () => {
            const rect = stage.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setStageSize({ width: rect.width, height: rect.height });
            }
        };

        update();
        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(update);
            observer.observe(stage);

            return () => observer.disconnect();
        }
        window.addEventListener('resize', update);

        return () => window.removeEventListener('resize', update);
    }, [calibrating]);

    function updateWidth(next: number) {
        const clamped = clampNumber(Math.round(next * 2) / 2, spec.minPx, spec.maxPx);
        setCal({ key: specKey, width: clamped, calibrated: true });
    }

    function selectMode(nextMode: CalibrationMode) {
        if (nextMode === mode) return;
        setMode(nextMode);
        setCal({ key: '', width: null, calibrated: false });
    }

    function keepScale() {
        const next = widthPx / spec.refMm;
        saveScale(next);
        setScale(next);
    }

    function matchCardAgain() {
        setCal({ key: '', width: null, calibrated: false });
        setScale(undefined);
    }

    function startDrag(event: ReactPointerEvent<HTMLSpanElement>) {
        if (!event.isPrimary || event.button !== 0) return;
        dragRef.current = { pointerId: event.pointerId, clientX: event.clientX, startWidth: widthPx };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function moveDrag(event: ReactPointerEvent<HTMLSpanElement>) {
        const active = dragRef.current;
        if (!active || active.pointerId !== event.pointerId) return;
        updateWidth(active.startWidth + (event.clientX - active.clientX));
    }

    function endDrag(event: ReactPointerEvent<HTMLSpanElement>) {
        if (dragRef.current?.pointerId === event.pointerId) {
            dragRef.current = null;
        }
    }

    const handleLeft = clampNumber(spec.padLeft + widthPx, 24, spec.trackWidth - 24);
    const cardEdgeHeight = Math.max(88, Math.min(Math.round((stageSize.height - 96) * 0.65), 148));
    const cardHeight = spec.isWide ? widthPx * spec.aspect : cardEdgeHeight;
    const cardRadius = (widthPx * CARD_CORNER) / spec.refMm;

    return (
        <dialog ref={dialog} className="ens-sizer" aria-labelledby="sizer-h" onClose={onClose}>
            <div className="ens-sizer__top">
                <div className="ens-sizer__head">
                    <h2 id="sizer-h">
                        {scale
                            ? 'Ukur cincin'
                            : mode === 'card'
                              ? 'Cocokkan dengan kartu'
                              : 'Cocokkan dengan penggaris'}
                    </h2>
                    <button type="button" className="ens-link-button" onClick={() => dialog.current?.close()}>
                        Tutup
                    </button>
                </div>
                {calibrating && (
                    <div className="ens-sizer__modes" role="group" aria-label="Alat pembanding">
                        <button
                            type="button"
                            className="ens-sizer__mode"
                            aria-pressed={mode === 'card'}
                            onClick={() => selectMode('card')}
                        >
                            Kartu KTP / ATM
                        </button>
                        <button
                            type="button"
                            className="ens-sizer__mode"
                            aria-pressed={mode === 'ruler'}
                            onClick={() => selectMode('ruler')}
                        >
                            {spec.isWide ? 'Penggaris 5 cm' : 'Penggaris 3 cm'}
                        </button>
                    </div>
                )}
            </div>
            <p className="ens-sizer__rotate">Putar HP ke posisi tegak untuk mengukur.</p>

            {scale ? (
                <>
                    <div className="ens-sizer__stage ens-sizer__stage--measure" aria-hidden="true">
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
                        <p className="ens-sizer__reading">
                            Ukuran {match?.size.number} <span>· Ø {millimetres(diameter)} mm</span>
                        </p>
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
                            <Arrow />
                        </button>
                        <button type="button" className="ens-link-button" onClick={matchCardAgain}>
                            Ulangi kalibrasi
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <div ref={stageRef} className="ens-sizer__stage ens-sizer__stage--calibrate">
                        <div className="ens-sizer__workspace" style={{ width: spec.trackWidth }}>
                            <p className="ens-sizer__hint">
                                {mode === 'ruler'
                                    ? 'Tempel penggaris di garis atas, sejajarkan angka 0 ke tepi kiri.'
                                    : spec.isWide
                                      ? 'Kartu mendatar: rapatkan tepi kiri ke garis hitam, lalu geser batas kanan.'
                                      : 'Kartu berdiri: rapatkan tepi kiri ke garis hitam, tepi bawah ke garis dasar.'}
                            </p>
                            <div className="ens-sizer__track">
                                <div className="ens-sizer__baseline" aria-hidden="true" />
                                <div
                                    className="ens-sizer__reference"
                                    style={{
                                        left: spec.padLeft,
                                        width: widthPx,
                                        height: mode === 'card' ? cardHeight : undefined,
                                    }}
                                >
                                    <div className="ens-sizer__anchor" aria-hidden="true" />
                                    {mode === 'card' ? (
                                        <div
                                            className={
                                                spec.isWide
                                                    ? 'ens-sizer__card'
                                                    : 'ens-sizer__card ens-sizer__card--edge'
                                            }
                                            style={{
                                                borderRadius: spec.isWide
                                                    ? cardRadius
                                                    : `0 0 ${cardRadius}px ${cardRadius}px`,
                                            }}
                                        >
                                            <span>KTP / ATM</span>
                                            {spec.isWide ? '85,6 × 53,98 mm' : 'Lebar 53,98 mm'}
                                        </div>
                                    ) : (
                                        <RulerStrip totalMm={spec.refMm} />
                                    )}
                                    <div className="ens-sizer__edge" aria-hidden="true" />
                                </div>
                                <span
                                    className="ens-sizer__handle"
                                    style={{ left: handleLeft }}
                                    aria-hidden="true"
                                    onPointerDown={startDrag}
                                    onPointerMove={moveDrag}
                                    onPointerUp={endDrag}
                                    onPointerCancel={endDrag}
                                    onLostPointerCapture={endDrag}
                                >
                                    <svg
                                        width="30"
                                        height="18"
                                        viewBox="0 0 30 18"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="m6 5-4 4 4 4M24 5l4 4-4 4" strokeWidth="1.8" />
                                        <path d="M12 4v10M15 3v12M18 4v10" strokeWidth="1.4" />
                                    </svg>
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="ens-sizer__controls">
                        <p>
                            {mode === 'card'
                                ? 'Geser tanda ↔ atau penggeser di bawah sampai sisi kanan kartu tepat sejajar garis.'
                                : `Geser tanda ↔ atau penggeser sampai angka ${spec.refMm / 10} cm pada penggaris sejajar garis kanan.`}
                        </p>
                        {zoomed && <ZoomWarning />}
                        <Slider
                            label="acuan"
                            value={widthPx}
                            min={spec.minPx}
                            max={spec.maxPx}
                            step={0.5}
                            onChange={updateWidth}
                        />
                        <button
                            type="button"
                            className="btn btn--primary"
                            disabled={zoomed || !activeCal.calibrated}
                            data-track="size_scale"
                            data-track-label={mode === 'card' ? 'Kartu dicocokkan' : 'Penggaris dicocokkan'}
                            onClick={keepScale}
                        >
                            Sudah pas
                            <Arrow />
                        </button>
                        <p className="ens-sizer__note">Kalibrasi hanya dilakukan sekali di perangkat ini.</p>
                        <button type="button" className="ens-link-button" onClick={onNoCard}>
                            Tidak ada kartu atau penggaris? Ukur jari dengan kertas
                        </button>
                    </div>
                </>
            )}
        </dialog>
    );
}

function RulerStrip({ totalMm }: { totalMm: number }) {
    const marks = Array.from({ length: totalMm + 1 }, (_, mm) => mm);

    return (
        <div className="ens-sizer__ruler" aria-hidden="true">
            {marks.map((mm) => {
                const major = mm % 10 === 0;
                const half = !major && mm % 5 === 0;
                const pct = (mm / totalMm) * 100;

                return (
                    <span
                        key={mm}
                        className={`ens-sizer__tick${major ? ' ens-sizer__tick--major' : half ? ' ens-sizer__tick--half' : ''}`}
                        style={{ left: `${pct}%` }}
                    >
                        {major && (
                            <span
                                className={
                                    mm === 0
                                        ? 'ens-sizer__cm ens-sizer__cm--start'
                                        : mm === totalMm
                                          ? 'ens-sizer__cm ens-sizer__cm--end'
                                          : 'ens-sizer__cm'
                                }
                            >
                                {mm / 10}
                            </span>
                        )}
                    </span>
                );
            })}
            <span className="ens-sizer__unit">cm</span>
        </div>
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

/** A slider with a − and a + beside it: taps step finely, holding repeats smoothly. */
function Slider({ label, value, min, max, step, onChange }: SliderProps) {
    const holdTimerRef = useRef<number | null>(null);
    const repeatTimerRef = useRef<number | null>(null);
    const didRepeatRef = useRef(false);
    const latestRef = useRef({ value, min, max, step, onChange });

    useEffect(() => {
        latestRef.current = { value, min, max, step, onChange };
    });

    function stopHold() {
        if (holdTimerRef.current !== null) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
        }
        if (repeatTimerRef.current !== null) {
            window.clearInterval(repeatTimerRef.current);
            repeatTimerRef.current = null;
        }
    }

    useEffect(() => stopHold, []);

    function stepBy(direction: -1 | 1) {
        const current = latestRef.current;
        const next = clampNumber(
            Number((current.value + direction * current.step).toFixed(2)),
            current.min,
            current.max,
        );
        current.value = next;
        current.onChange(next);
    }

    function startHold(direction: -1 | 1, event: ReactPointerEvent<HTMLButtonElement>) {
        if (!event.isPrimary || event.button !== 0) return;
        stopHold();
        didRepeatRef.current = false;
        holdTimerRef.current = window.setTimeout(() => {
            didRepeatRef.current = true;
            stepBy(direction);
            repeatTimerRef.current = window.setInterval(() => stepBy(direction), 65);
        }, 320);
    }

    function clickStep(direction: -1 | 1) {
        if (didRepeatRef.current) {
            didRepeatRef.current = false;

            return;
        }
        stepBy(direction);
    }

    return (
        <div className="ens-sizer__slider">
            <button
                type="button"
                aria-label={`Kecilkan ${label}`}
                onClick={() => clickStep(-1)}
                onPointerDown={(event) => startHold(-1, event)}
                onPointerUp={stopHold}
                onPointerCancel={stopHold}
                onPointerLeave={stopHold}
            >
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
            <button
                type="button"
                aria-label={`Besarkan ${label}`}
                onClick={() => clickStep(1)}
                onPointerDown={(event) => startHold(1, event)}
                onPointerUp={stopHold}
                onPointerCancel={stopHold}
                onPointerLeave={stopHold}
            >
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

function calibrationSpec(mode: CalibrationMode, stageSize: StageSize): CalibrationSpec {
    const isWide = stageSize.width >= 560 && stageSize.height >= 260;
    const trackWidth = isWide ? Math.min(stageSize.width - 48, 600) : stageSize.width;
    const padLeft = isWide ? 24 : stageSize.width < 380 ? 8 : 14;
    const padRight = isWide ? 24 : stageSize.width < 380 ? 8 : 12;
    const trackInner = Math.max(120, trackWidth - padLeft - padRight);

    if (mode === 'ruler') {
        const refMm = isWide ? 50 : 30;
        const maxPx = Math.max(120, Math.min(trackInner, Math.round(refMm * 9)));
        const minPx = Math.min(Math.round(refMm * 2.5), Math.round(maxPx * 0.5));

        return { isWide, trackWidth, padLeft, padRight, refMm, minPx, maxPx, aspect: 0 };
    }

    if (isWide) {
        const aspect = CARD_SHORT / CARD_LONG;
        const availHeight = Math.max(120, stageSize.height - 108);
        const maxByWidth = Math.min(trackInner, Math.round(CARD_LONG * 7.5));
        const maxByHeight = Math.floor(availHeight / aspect);
        const maxPx = Math.max(180, Math.min(maxByWidth, maxByHeight));
        const minPx = Math.min(160, Math.round(maxPx * 0.5));

        return { isWide, trackWidth, padLeft, padRight, refMm: CARD_LONG, minPx, maxPx, aspect };
    }

    const maxPx = Math.max(160, Math.min(trackInner, Math.round(CARD_SHORT * 8.5)));
    const minPx = Math.min(140, Math.round(maxPx * 0.5));

    return { isWide, trackWidth, padLeft, padRight, refMm: CARD_SHORT, minPx, maxPx, aspect: 0 };
}

function clampNumber(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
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
