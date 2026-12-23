// Ders programı, sınav takvimi ve önem sırası (ÖRNEK). Kendi programını buraya yaz.

export type Ders = { id: string; ad: string; kisa: string; renk: string };
export const DERSLER: Record<string, Ders> = {
  mat: { id: 'mat', ad: 'Matematik I', kisa: 'MAT101', renk: '#F2C94C' },
  fiz: { id: 'fiz', ad: 'Fizik I', kisa: 'FIZ101', renk: '#EB5757' },
  prog: { id: 'prog', ad: 'Programlamaya Giriş', kisa: 'BIL101', renk: '#2A9D8F' },
  ing: { id: 'ing', ad: 'İngilizce I', kisa: 'ING101', renk: '#F2994A' },
};

// gun: 1 = Pazartesi … 5 = Cuma
export type Saat = { gun: number; s: string; e: string; ders: string; yer?: string; not?: string };
export const PROGRAM: Saat[] = [
  { gun: 1, s: '09:00', e: '11:00', ders: 'mat', yer: 'A-101' },
  { gun: 2, s: '13:00', e: '15:00', ders: 'fiz' },
  { gun: 3, s: '10:00', e: '13:00', ders: 'prog', yer: 'Lab-1' },
  { gun: 4, s: '09:00', e: '11:00', ders: 'mat' },
];
export const UZAKTAN = 'İngilizce I uzaktan eğitimle.';

export type Sinav = { tarih: string; s: string; e: string; ders: string; yer?: string; tur: 'vize' | 'final' };
export const SINAVLAR: Sinav[] = [
  { tarih: '2027-04-05', s: '10:00', e: '11:00', ders: 'mat', tur: 'vize' },
  { tarih: '2027-04-07', s: '13:00', e: '14:00', ders: 'prog', tur: 'vize' },
];

// Önem: dersin ağırlığı ve sınavın zorluğu. pay: çalışma süresinin yaklaşık yüzdesi.
export type Onem = { ders: string; derece: 4 | 3 | 2 | 1; neden: string; pay?: number };
export const ONEM: Onem[] = [
  { ders: 'prog', derece: 4, pay: 40, neden: 'Bölümün temeli; pratikle oturur.' },
  { ders: 'mat', derece: 4, pay: 30, neden: 'Diğer derslerin de temeli.' },
  { ders: 'fiz', derece: 3, pay: 20, neden: 'Konu geniş, erken başla.' },
  { ders: 'ing', derece: 2, pay: 10, neden: 'Her gün biraz kelime yeter.' },
];
export const DERECE = ['', 'Düşük', 'Orta', 'Yüksek', 'Çok yüksek'];
