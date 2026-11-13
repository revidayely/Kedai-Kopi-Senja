export type MenuItem = {
    id: number;
    nama: string;
    kategori: string;
    harga: number;
    stokPorsi: number;
    aktif: boolean;
};

export type CartItem = {
    menuId: number;
    nama: string;
    harga: number;
    jumlah: number;
};

export type Order = {
    id:string;
    meja: string;
    items: CartItem[];
    total: number;
    metodePembayaran: "Tunai" | "QRIS";
    status: "Baru" | "Diproses" | "Selesai" | "Dibatalkan";
    DibuatPada:string;
};