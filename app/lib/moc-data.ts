import type { MenuItem,Order } from "../types";

export const MenuAwal: MenuItem[]= [
   {
    id: 1,
    nama: "Kopi Senja",
    kategori: "kopi",
    harga: 18000,
    stokPorsi: 12,
    aktif:true
   },
   {
    id: 2,
    nama: "Kopi Susu",
    kategori: "kopi",
    harga: 22000,
    stokPorsi: 8,
    aktif:true
   },
   {
    id: 3,
    nama: "Teh Lemon",
    kategori: "Non- kopi",
    harga: 15000,
    stokPorsi: 10,
    aktif:true
   },
   {
    id: 4,
    nama: "Roti Bakar",
    kategori: "Makanan",
    harga: 17000,
    stokPorsi: 10,
    aktif:true
   },
];

export const pesananAwal: Order[] = [];
