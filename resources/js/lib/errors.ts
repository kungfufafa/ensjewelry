/** The error prop every error page receives (HandleInertiaRequests::error_page). */
export interface ErrorProps {
    error: {
        status: number;
        message: string;
    };
}

const copy: Record<number, [string, string]> = {
    403: ['Akses ditolak', 'Anda tidak punya izin untuk membuka halaman ini.'],
    404: ['Halaman tidak ditemukan', 'Alamatnya mungkin salah ketik, atau halamannya sudah dipindahkan.'],
    419: ['Sesi berakhir', 'Halaman ini terlalu lama terbuka. Muat ulang, lalu coba lagi.'],
    429: ['Terlalu banyak permintaan', 'Tunggu sebentar, lalu coba lagi.'],
    500: ['Terjadi kesalahan', 'Ada masalah di sistem kami. Coba lagi beberapa saat lagi.'],
    503: ['Sedang dalam perbaikan', 'Situs sedang diperbarui. Coba lagi beberapa saat lagi.'],
};

/** An error's headline and the line under it; a status without words of its own reads as a 404 or a 500. */
export function errorCopy(status: number): [string, string] {
    return copy[status] ?? (status >= 500 ? copy[500] : copy[404]);
}
