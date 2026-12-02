// Metric definitions shown in tooltips; identical to the backend definitions (spec §5).

export const DEFINITIONS = {
    totalVisitors: 'Jumlah pengunjung unik per hari, dijumlahkan untuk semua hari dalam periode (visitor-days).',
    uniqueVisitors: 'Jumlah pengunjung berbeda yang memiliki sesi dalam periode.',
    newVisitors: 'Pengunjung berbeda yang memulai sesi pertamanya dalam periode.',
    returningVisitors: 'Pengunjung berbeda yang memiliki minimal satu sesi kunjungan ulang dalam periode.',
    sessions:
        'Jumlah sesi yang dimulai dalam periode. Sesi berakhir setelah tidak ada aktivitas selama batas waktu sesi.',
    pageviews: 'Jumlah tampilan halaman dalam periode.',
    avgDurationMs: 'Rata-rata durasi sesi. Untuk sesi satu halaman dipakai waktu aktif bila lebih panjang.',
    bounceRate:
        'Sesi tanpa interaksi (satu halaman, tanpa klik, aktif kurang dari 10 detik, tanpa konversi) dibagi jumlah sesi. Makin rendah makin baik.',
    engagementRate: 'Sesi engaged (aktif minimal 10 detik, lebih dari satu halaman, atau konversi) dibagi jumlah sesi.',
    conversions: 'Jumlah kejadian sasaran (Chat WhatsApp, petunjuk arah, Instagram).',
    conversionRate: 'Sesi yang berkonversi dibagi jumlah sesi.',
} as const;
