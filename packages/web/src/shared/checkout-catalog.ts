export const deliveryFee = 5000;
export const products = [
  { id: 'spike', model: '01', name: 'Өргөст гинжтэй чихэвч', short: 'Өргөст гинж', originalPrice: 119800, price: 59900,
    images: ['ethernyx-1', 'ethernyx-2', 'ethernyx-3'],
    description: 'Мөнгөлөг, өргөст хэлбэрийн гинжээр чимэглэсэн утастай чихэвч.' },
  { id: 'link', model: '02', name: 'Холбоост гинжтэй чихэвч', short: 'Холбоост гинж', originalPrice: 119800, price: 59900,
    images: ['ethernyx-4', 'ethernyx-5', 'ethernyx-6'],
    description: 'Мөнгөлөг урт холбоос бүхий гинжээр чимэглэсэн утастай чихэвч.' },
];
export type Product = (typeof products)[number];
