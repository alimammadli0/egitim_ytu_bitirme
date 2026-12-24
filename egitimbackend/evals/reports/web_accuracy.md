# Web ve kampüs yanıtlarının doğruluğu

**%84,5**, 200 soru, hedef %85,0. Yanıtlanamayan istek: 0. Bunlar yanlış sayılırsa: %84,5.

- Geliştirme sırasında hiç bakılmamış sorular: %82,0 (150). Yönergeler ilk 50 sorunun yanıtlarına bakılarak iyileştirildi.
- Bir kişinin kontrol ettiği sorular: –
- Henüz kontrol edilmemiş sorular: %84,5 (200)
- En az bir web bağlantısı içeren yanıtlar: %95,0
- Kullanılan araçlar: search_campus (4), web_search (197)

Sorular ve doğru yanıtlar üniversitelerin resmî sayfalarından toplandı. Sayfalar, asistanın da kullandığı Tavily aramasıyla bulundu; bu yüzden sonuç bir miktar iyimser olabilir. Model yanıtın sonuna bir ANAHTAR satırı yazar ve yalnızca bu satır karşılaştırılır.

| Üniversite | Doğruluk (soru) |
|---|---|
| Ankara | %80,0 (20) |
| Bilkent | %75,0 (20) |
| Boğaziçi | %90,0 (20) |
| Ege | %95,0 (20) |
| Hacettepe | %80,0 (20) |
| Koç | %80,0 (20) |
| Marmara | %90,0 (20) |
| ODTÜ | %95,0 (20) |
| YTÜ | %75,0 (20) |
| İTÜ | %85,0 (20) |

| Konu | Doğruluk (soru) |
|---|---|
| ders programı | %89,7 (29) |
| hazırlık | %70,0 (20) |
| kampüs | %93,8 (16) |
| kütüphane | %83,9 (31) |
| tarihçe | %90,5 (21) |
| ulaşım | %100,0 (2) |
| yemekhane | %75,0 (4) |
| yurt | %80,0 (35) |
| yönetmelik | %100,0 (2) |
| öğretmenler | %80,0 (15) |
| ücret | %88,0 (25) |

## Yanlış yanıtlar

- **ITU-01** İTÜ öğrenci yurtlarının toplam kapasitesi kaç kişidir? Beklenen: 5235. Gelen: ANAHTAR: 5300
- **EGE-01** Ege Üniversitesi Öğrenci Köyü'nün öğrenci kapasitesi kaçtır? Beklenen: 1776. Gelen: ANAHTAR: 2268
- **BILKENT-03** Bilkent Merkez Kampüs yurtlarında özel banyolu çift kişilik odanın 2026-2027 bahar yarıyılı kişi başı ücreti kaç TL'dir? Beklenen: 210870. Gelen: ANAHTAR: 82.108,70 TL
- **BILKENT-04** Bilkent Doğu Kampüs yurtlarında standart tek kişilik odanın 2026-2027 bahar yarıyılı ücreti kaç TL'dir? Beklenen: 166675. Gelen: ANAHTAR: 24.166,675 TL
- **BOUN-07** Boğaziçi Üniversitesi YADYOK Kütüphanesi hangi kampüstedir? Beklenen: Anadolu Hisarı|Anadoluhisarı. Gelen: ANAHTAR satırı yok
- **AU-07** Ankara Üniversitesi Cumhuriyet Öğrenci Evi kaç öğrenciye barınma olanağı sağlıyor? Beklenen: 216. Gelen: ANAHTAR: 186
- **BILKENT-07** Bilkent Üniversitesi yurtları kaç öğrenciye ev sahipliği yapıyor? Beklenen: 4886. Gelen: ANAHTAR: 4.800 - 4.904
- **YTU-08** YTÜ Davutpaşa Kampüsü'ndeki tarihi kışlanın mimarının kim olduğu tahmin ediliyor? Beklenen: Balyan. Gelen: ANAHTAR: II. Mahmud dönemi askerî reformları
- **HU-08** Hacettepe Üniversitesi Beytepe Kız Öğrenci Yurdu hangi öğrenci kasabasında yer alır? Beklenen: Süleyman Sağlam. Gelen: ANAHTAR: Beytepe Kampüsü
- **BILKENT-08** Bilkent Üniversitesi yurtları kaç binadan oluşuyor? Beklenen: 25. Gelen: ANAHTAR: 26
- **ODTU-09** ODTÜ'de öğretime ilk açılan bölüm hangisidir? Beklenen: Mimarlık. Gelen: ANAHTAR: Şehir ve Bölge Planlama
- **HU-09** Hacettepe Üniversitesi kütüphanelerinden lisans öğrencileri kaç kitap ödünç alabilir? Beklenen: 10|on. Gelen: ANAHTAR: Belirtilmemiş
- **MU-09** Marmara Üniversitesi yurtlarına başvuracak öğrenciler kaç yaşını doldurmamış olmalıdır? Beklenen: 30|otuz. Gelen: ANAHTAR: 35
- **KU-09** Koç Üniversitesi Öğrenci Merkezi'ndeki yemekhane kaç kişiliktir? Beklenen: 600. Gelen: ANAHTAR satırı yok
- **YTU-10** YTÜ'de zorunlu İngilizce hazırlık öğretimi hangi kampüste yapılıyor? Beklenen: Davutpaşa. Gelen: ANAHTAR satırı yok
- **HU-10** Hacettepe Üniversitesi kütüphanelerinde lisans öğrencileri kitapları kaç gün süreyle ödünç alabilir? Beklenen: 30|otuz. Gelen: ANAHTAR: Günlük
- **AU-10** Ankara Üniversitesi Bilgisayar Mühendisliği'nde 2013 ve sonrası girişli öğrencilerin zorunlu stajı kaç iş günüdür? Beklenen: 30|otuz. Gelen: ANAHTAR: 30 iş günü (tek staj için) veya en az 40 iş günü (iki farklı staj için)
- **YTU-11** YTÜ'de İngilizce hazırlıktan muaf olmak için TOEFL iBT sınavından en az kaç puan gerekir (İngilizce Öğretmenliği dışındaki programlar)? Beklenen: 72. Gelen: ANAHTAR: 50
- **HU-11** Hacettepe Üniversitesi kütüphanelerinde ayırtılmamış bir kitabın süresi kaç kez uzatılabilir? Beklenen: 2|iki. Gelen: ANAHTAR: 1 kez
- **MU-13** Marmara Üniversitesi kütüphanesinde hangi otomasyon sistemi kullanılıyor? Beklenen: YORDAM. Gelen: ANAHTAR: Kütüphane otomasyonu
- **KU-13** Koç Üniversitesi eğitim ücreti kredi kartına en fazla kaç taksitle ödenebilir? Beklenen: 8|sekiz. Gelen: ANAHTAR: 4
- **YTU-14** YTÜ İngilizce Yeterlik Sınavı'nda (İYS) AA notu almak için en az kaç puan gerekir? Beklenen: 90. Gelen: ANAHTAR satırı yok
- **AU-14** Ankara Üniversitesi Bilgisayar Mühendisliği'nde Donanım Anabilim Dalı Başkanı kimdir? Beklenen: Bostancı. Gelen: ANAHTAR satırı yok
- **ITU-15** İTÜ'de lisans hazırlığı geçmek için İTÜ YDY Yeterlik sınavından en az kaç puan gerekir? Beklenen: 60. Gelen: ANAHTAR: 25/50
- **BILKENT-15** Bilkent Bilgisayar Mühendisliği'nde her yaz stajı en az kaç hafta sürmelidir? Beklenen: 4|dört. Gelen: ANAHTAR: Belirtilmemiş
- **ITU-16** İTÜ lisans hazırlık muafiyeti için 21 Ocak 2026'dan önce girilen TOEFL iBT sınavından en az kaç puan gerekir? Beklenen: 72. Gelen: ANAHTAR: 91
- **KU-16** Koç Üniversitesi Bilgisayar Mühendisliği'nde COMP 132 dersinin ön koşulu olan dersin kodu nedir? Beklenen: COMP 100|COMP100. Gelen: ANAHTAR: Belirtilmemiş
- **AU-18** Ankara Üniversitesi Dil ve Tarih-Coğrafya Fakültesi hangi yıl açıldı? Beklenen: 1935. Gelen: ANAHTAR: 1940
- **BOUN-19** Boğaziçi Üniversitesi Yönetim Bilişim Sistemleri bölüm başkanı kimdir? Beklenen: Mehmet Nafiz Aydın|Mehmet N Aydın. Gelen: ANAHTAR: Prof. Dr. Bilgin Metin
- **KU-19** Koç Üniversitesi'nde İngilizce hazırlığı geçmek için PTE Academic'ten en az kaç puan gerekir? Beklenen: 67. Gelen: ANAHTAR satırı yok
- **YTU-20** YTÜ Bilgisayar Mühendisliği Bölümü'nün kendi sitesine göre bölümde kaç öğretim üyesi var? Beklenen: 21. Gelen: ANAHTAR satırı yok

Tarih: 2026-12-25 02:38 · Model: gemini-3.5-flash-lite
