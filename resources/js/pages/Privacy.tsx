import '../../css/home.css';
import '../../css/privacy.css';

import ConsentBanner, { LegalLinks } from '../analytics/ConsentBanner';
import { openConsentSettings } from '../analytics/consent';
import { useAnalytics } from '../analytics/useAnalytics';
import { instagram, newTab, threads, whatsapp } from '../lib/site';

const collected = [
    'Halaman yang dibuka, judul halaman, dan berapa lama halaman itu benar-benar dibaca.',
    'Klik pada tombol dan tautan penting, misalnya tombol WhatsApp, peta showroom, dan Instagram, beserta nama tombolnya.',
    'Bagian halaman yang terlihat dan seberapa jauh halaman digulir.',
    'Jenis perangkat, browser, sistem operasi, lebar layar, bahasa, dan zona waktu browser.',
    'Perkiraan lokasi sampai tingkat negara, provinsi, atau kota, diturunkan dari alamat IP atau zona waktu tanpa menyimpan alamat IP itu.',
    'Situs asal kunjungan (referrer) dan parameter kampanye seperti utm_source atau utm_campaign. Parameter lain di alamat halaman tidak disimpan.',
    'Dengan persetujuan Anda: kode pengunjung acak yang anonim, agar kunjungan berikutnya dikenali sebagai kunjungan kembali.',
];

const notCollected = [
    'Alamat IP tidak pernah disimpan. Alamat IP hanya dipakai sesaat untuk memperkirakan lokasi dan membuat kode harian anonim.',
    'Tidak ada nama, nomor telepon, email, atau data pribadi lain yang dikumpulkan.',
    'Isi formulir dan apa yang Anda ketik tidak pernah direkam.',
    'Tidak ada layanan analitik atau iklan pihak ketiga, dan data tidak dijual atau dibagikan.',
];

export default function Privacy() {
    useAnalytics();

    return (
        <>
            <header className="nav nav--split">
                <div className="wrap nav__bar">
                    <a className="skip-link" href="#top">
                        Lewati ke isi
                    </a>
                    <a className="nav__logo" href="/">
                        <img src="/ens/logo-ring.png" alt="" width={31} height={40} />
                        En's Collections
                    </a>
                    <div className="nav__actions">
                        <a
                            {...newTab}
                            className="btn btn--primary"
                            href={whatsapp()}
                            data-track="whatsapp_click"
                            data-track-label="Chat WhatsApp (kebijakan privasi)"
                        >
                            WhatsApp
                        </a>
                    </div>
                </div>
            </header>

            <main id="top" className="ens-privacy">
                <div className="wrap ens-privacy__wrap">
                    <a className="ens-privacy__back" href="/">
                        Kembali ke beranda
                    </a>
                    <p className="t-label">Diperbarui 2 Desember 2026</p>
                    <h1>Kebijakan privasi</h1>
                    <p className="ens-privacy__lead">
                        En's Collections mengukur kunjungan situs ini dengan sistem analitik milik sendiri, tanpa
                        layanan pihak ketiga, agar kami tahu koleksi dan informasi apa yang paling dibutuhkan
                        pengunjung.
                    </p>

                    <section aria-labelledby="dikumpulkan-h">
                        <h2 id="dikumpulkan-h">Data yang kami catat</h2>
                        <ul>
                            {collected.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section aria-labelledby="tidak-h">
                        <h2 id="tidak-h">Data yang tidak kami catat</h2>
                        <ul>
                            {notCollected.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section aria-labelledby="cookie-h">
                        <h2 id="cookie-h">Cookie dan persetujuan</h2>
                        <p>
                            Saat pertama berkunjung, Anda bisa memilih <strong>Terima</strong> atau{' '}
                            <strong>Tolak</strong>.
                        </p>
                        <dl className="ens-privacy__modes">
                            <div>
                                <dt>Jika Anda menerima</dt>
                                <dd>
                                    Kami memasang satu cookie, <code>ens_vid</code>, berisi kode acak tanpa data
                                    pribadi. Cookie ini berlaku 400 hari dan hanya dibaca oleh situs ini.
                                </dd>
                            </div>
                            <div>
                                <dt>Jika Anda menolak atau belum memilih</dt>
                                <dd>
                                    Tidak ada cookie analitik. Kunjungan dihitung secara anonim dengan kode harian yang
                                    dibuat dengan kunci acak yang diganti setiap hari, sehingga kunjungan Anda tidak
                                    bisa dikenali kembali atau dihubungkan dengan hari lain.
                                </dd>
                            </div>
                            <div>
                                <dt>Sinyal privasi browser</dt>
                                <dd>
                                    Jika browser Anda mengirim Global Privacy Control atau Do Not Track, kami
                                    menganggapnya sebagai penolakan dan tidak menampilkan pertanyaan cookie.
                                </dd>
                            </div>
                        </dl>
                        <p>
                            Pilihan Anda disimpan di browser ini. Anda bisa mengubah atau menarik persetujuan kapan saja
                            lewat{' '}
                            <button
                                type="button"
                                className="ens-link-button ens-privacy__inline"
                                onClick={openConsentSettings}
                            >
                                Pengaturan cookie
                            </button>
                            . Jika Anda menolak setelah sebelumnya menerima, cookie <code>ens_vid</code> langsung
                            dihapus. Menghapus data situs di pengaturan browser juga menghapus pilihan dan cookie
                            tersebut.
                        </p>
                    </section>

                    <section aria-labelledby="simpan-h">
                        <h2 id="simpan-h">Berapa lama data disimpan</h2>
                        <p>
                            Catatan kunjungan rinci disimpan sekitar 13 bulan, lalu dihapus otomatis. Setelah itu yang
                            tersisa hanya ringkasan harian berupa angka total, misalnya jumlah kunjungan per hari, yang
                            tidak bisa dihubungkan dengan pengunjung mana pun. Data hanya bisa dilihat oleh tim En's
                            Collections yang berwenang.
                        </p>
                    </section>

                    <section aria-labelledby="kontak-h">
                        <h2 id="kontak-h">Pertanyaan</h2>
                        <p>
                            Untuk pertanyaan tentang privasi, hubungi kami lewat{' '}
                            <a
                                {...newTab}
                                href={whatsapp("Halo En's Collections, saya ingin bertanya tentang kebijakan privasi.")}
                            >
                                WhatsApp
                            </a>{' '}
                            atau datang langsung ke showroom kami di Cirebon dan Bandung.
                        </p>
                    </section>
                </div>
            </main>

            <footer className="ens-footer ens-privacy__footer">
                <div className="wrap">
                    <div className="ens-footer__legal">
                        <span>© 2026 En's Collections</span>
                        <LegalLinks />
                        <span className="ens-footer__social">
                            <a {...newTab} href={instagram}>
                                Instagram
                            </a>
                            <a {...newTab} href={threads}>
                                Threads
                            </a>
                        </span>
                    </div>
                </div>
            </footer>

            <ConsentBanner />
        </>
    );
}
