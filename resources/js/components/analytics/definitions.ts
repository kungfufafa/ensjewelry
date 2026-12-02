// Metric definitions shown in tooltips; same meaning as the backend definitions (spec §5), worded with the dashboard glossary.

export const DEFINITIONS = {
    totalVisitors:
        'Jumlah pengunjung unik per hari, dijumlahkan untuk semua hari dalam periode. Pengunjung yang datang di dua hari berbeda dihitung dua kali.',
    uniqueVisitors: 'Jumlah pengunjung berbeda yang memiliki sesi dalam periode.',
    newVisitors: 'Pengunjung berbeda yang memulai sesi pertamanya dalam periode.',
    returningVisitors: 'Pengunjung berbeda yang memiliki minimal satu sesi kunjungan ulang dalam periode.',
    sessions:
        'Jumlah sesi yang dimulai dalam periode. Sesi berakhir setelah tidak ada aktivitas selama batas waktu sesi.',
    pageviews: 'Jumlah tampilan halaman dalam periode.',
    avgDurationMs: 'Durasi rata-rata sesi. Untuk sesi satu halaman dipakai waktu aktif bila lebih panjang.',
    bounceRate:
        'Rasio pentalan: sesi tanpa interaksi (satu halaman, tanpa klik, aktif kurang dari 10 detik, tanpa konversi) dibagi jumlah sesi. Makin rendah makin baik.',
    engagementRate:
        'Rasio interaksi: sesi dengan interaksi (aktif minimal 10 detik, lebih dari satu halaman, atau ada konversi) dibagi jumlah sesi.',
    conversions:
        'Jumlah konversi, yaitu kejadian sasaran: Chat WhatsApp, petunjuk arah showroom, dan Kunjungi Instagram.',
    conversionRate: 'Tingkat konversi: sesi yang berkonversi dibagi jumlah sesi.',
} as const;
