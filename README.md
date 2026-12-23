# Kule

> **EN:** Kule ("tower") is a personal day planner and habit tracker built with Expo / React Native Web. Every finished task adds a glass block to an isometric tower, so your day literally grows. It runs in the browser (installable as a PWA), works offline on one device, and syncs across devices through Firestore using an account code instead of a login.

Kule, günlük işleri, çalışma sürelerini ve dersleri tek ekranda toplayan bir plan ve alışkanlık uygulamasıdır. Biten her görev, süresi kadar yükselen bir cam modül olarak kuleye eklenir.

![Kule ekranı](docs/ekran.png)

## Neler var

- **Genel bakış:** 7/30/90 günlük özet, günlük çalışma grafiği, haftalık hedef, bugünün görevleri
- **Plan ve kule:** günün saat saat planı ve tamamlanan işlerden yükselen izometrik kule
- **Görevler:** süreli ya da tek dokunuşlu görevler, kategoriler, hatırlatıcılar, "yapılana kadar bekleyen" tek seferlik işler
- **Çalışma oturumu:** göreve bağlı sayaç; bitince süre o güne yazılır
- **Ders ve sınavlar:** haftalık ders programı, sınav takvimi, derslerin önem sırası (`src/dersProgrami.ts`)
- **Mesajlar:** dışarıdan gelen önemli e-posta ve mesaj özetlerini kutulara (ders, başvuru, etkinlik…) ayırır
- **Biletlerim, Finans:** etkinlik biletleri ve kart/ödeme takibi (veriyi kendi betiğinle hesabına yazarsın)
- **Grafikler:** günlük ve kategori bazında süre grafikleri
- **Temalar:** "Orman" ve "Akşam" temaları, şeffaf cam paneller, kendi arka plan resmini yükleme

## Çalıştırma

```bash
npm install
npm run web          # geliştirme sunucusu
npm run build:web    # dist/ altına statik web sürümü
```

Firebase olmadan da çalışır: veriler yalnız o tarayıcıda (localStorage) tutulur.

### Cihazlar arası eşitleme (isteğe bağlı)

1. Firebase konsolunda bir proje ve Firestore veritabanı aç.
2. Web uygulaması ekle, değerleri `src/firebaseConfig.ts` içine yaz.
3. `firestore.rules` dosyasını yükle: `firebase deploy --only firestore:rules`.
4. Web sürümünü yayınlamak için: `npm run build:web` sonra `firebase deploy --only hosting`.

Her cihaz ilk açılışta `tk-` ile başlayan bir hesap kodu üretir. Başka bir cihazı bağlamak için Ayarlar > "Başka cihazdaki hesabı bağla" bölümüne bu kodu yaz.

## Güvenlik notu

Uygulamada kullanıcı girişi yok. Hesap kodu bir anahtar gibidir: kodu bilen o hesabın verisini okuyup yazabilir. Kod kriptografik rastgele sayıyla üretilir ve kurallar kök koleksiyonun listelenmesine izin vermez. Yine de kodunu kimseyle paylaşma. Birden çok kullanıcıya açacaksan Firebase Authentication ekleyip kuralları `request.auth.uid` ile bağla.

## Durum

Kişisel kullanım için yazıldı ve her gün kullanılıyor. Bazı sayfalar (Mesajlar, Biletlerim, Finans) verisini ayrı betiklerden alır; o betikler kişisel veriyle çalıştığı için bu depoda yok, sayfalar veri gelmezse boş görünür. Günlük arka plan resimleri de depoda yok: `public/bg/gunluk/01.jpg … 30.jpg` olarak kendi resimlerini koyabilir ya da Ayarlar'dan resim yükleyebilirsin.

## Lisans

MIT
