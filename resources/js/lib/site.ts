export const whatsappNumber = '6285218396422';
export const instagram = 'https://www.instagram.com/enscollections/';
export const threads = 'https://www.threads.com/@enscollections';

export function whatsapp(message?: string) {
    const chat = `https://wa.me/${whatsappNumber}`;

    return message ? `${chat}?text=${encodeURIComponent(message)}` : chat;
}
