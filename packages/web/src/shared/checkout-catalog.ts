export const deliveryFee = 5000;
export type Product = {
  id: string;
  model: string;
  name: string;
  short: string;
  originalPrice?: number;
  price: number;
  images: [string, ...string[]];
  description: string;
  packageNote?: string;
};

export const products: Product[] = [
  { id: 'spike', model: '01', name: 'Өргөст гинжтэй чихэвч', short: 'Өргөст гинж', originalPrice: 119800, price: 59900,
    images: ['ethernyx-1', 'ethernyx-2', 'ethernyx-3'],
    description: 'Мөнгөлөг, өргөст хэлбэрийн гинжээр чимэглэсэн утастай чихэвч.' },
  { id: 'link', model: '02', name: 'Холбоост гинжтэй чихэвч', short: 'Холбоост гинж', originalPrice: 119800, price: 59900,
    images: ['ethernyx-4', 'ethernyx-5', 'ethernyx-6'],
    description: 'Мөнгөлөг урт холбоос бүхий гинжээр чимэглэсэн утастай чихэвч.' },
  { id: 'mini-mp3', model: '03', name: 'Мини USB MP3 тоглуулагч', short: 'Мини USB MP3 тоглуулагч', price: 25000,
    images: ['ethernyx-mini-mp3-gray', 'ethernyx-mini-mp3-usb-detail', 'ethernyx-mini-mp3-angle'],
    description: 'Мөнгөлөг өнгөтэй, дижитал LCD дэлгэцтэй, авсаархан USB MP3 тоглуулагч. 32 ГБ хүртэлх TF (microSD) санах ойн карт дэмжинэ.',
    packageNote: 'Санах ойн карт дагалдахгүй.' },
];
