# Web ve kampüs yanıtlarının doğruluğu

**%87,0**, 200 soru, hedef %85,0. Yanıtlanamayan istek: 0. Bunlar yanlış sayılırsa: %87,0.

- Geliştirme sırasında hiç bakılmamış sorular: %84,0 (150). Yönergeler ilk 50 sorunun yanıtlarına bakılarak iyileştirildi.
- Bir kişinin kontrol ettiği sorular: –
- Henüz kontrol edilmemiş sorular: %87,0 (200)
- En az bir web bağlantısı içeren yanıtlar: %91,0
- Kullanılan araçlar: search_campus (6), search_programs (2), web_search (195)

Sorular ve doğru yanıtlar üniversitelerin resmî sayfalarından toplandı. Sayfalar, asistanın da kullandığı Tavily aramasıyla bulundu; bu yüzden sonuç bir miktar iyimser olabilir. Model yanıtın sonuna bir ANAHTAR satırı yazar ve yalnızca bu satır karşılaştırılır.

| Üniversite | Doğruluk (soru) |
|---|---|
| Ankara | %85,0 (20) |
| Bilkent | %85,0 (20) |
| Boğaziçi | %85,0 (20) |
| Ege | %95,0 (20) |
| Hacettepe | %80,0 (20) |
| Koç | %85,0 (20) |
| Marmara | %90,0 (20) |
| ODTÜ | %100,0 (20) |
| YTÜ | %85,0 (20) |
| İTÜ | %80,0 (20) |

| Konu | Doğruluk (soru) |
|---|---|
| ders programı | %93,1 (29) |
| hazırlık | %85,0 (20) |
| kampüs | %100,0 (16) |
| kütüphane | %80,6 (31) |
| tarihçe | %100,0 (21) |
| ulaşım | %100,0 (2) |
| yemekhane | %50,0 (4) |
| yurt | %80,0 (35) |
| yönetmelik | %100,0 (2) |
| öğretmenler | %66,7 (15) |
| ücret | %96,0 (25) |

## Yanlış yanıtlar

- **ITU-01** İTÜ öğrenci yurtlarının toplam kapasitesi kaç kişidir? Beklenen: 5235. Gelen: ANAHTAR: 5.300
- **EGE-01** Ege Üniversitesi Öğrenci Köyü'nün öğrenci kapasitesi kaçtır? Beklenen: 1776. Gelen: ANAHTAR: 2268
- **YTU-06** YTÜ yemekhaneleri eğitim-öğretim döneminde günde kaç kişiye hizmet veriyor? Beklenen: 10000|10 bin|on bin. Gelen: ANAHTAR satırı yok
- **BOUN-06** Boğaziçi Üniversitesi merkez kütüphanesi hangi kampüstedir? Beklenen: Kuzey. Gelen: ANAHTAR: Bebek Kampüsü
- **BOUN-07** Boğaziçi Üniversitesi YADYOK Kütüphanesi hangi kampüstedir? Beklenen: Anadolu Hisarı|Anadoluhisarı. Gelen: ANAHTAR satırı yok
- **AU-07** Ankara Üniversitesi Cumhuriyet Öğrenci Evi kaç öğrenciye barınma olanağı sağlıyor? Beklenen: 216. Gelen: ANAHTAR: 172
- **BILKENT-07** Bilkent Üniversitesi yurtları kaç öğrenciye ev sahipliği yapıyor? Beklenen: 4886. Gelen: ANAHTAR: 4.904
- **BILKENT-08** Bilkent Üniversitesi yurtları kaç binadan oluşuyor? Beklenen: 25. Gelen: ANAHTAR: 26
- **HU-09** Hacettepe Üniversitesi kütüphanelerinden lisans öğrencileri kaç kitap ödünç alabilir? Beklenen: 10|on. Gelen: ANAHTAR satırı yok
- **AU-09** Ankara Üniversitesi Vehbi Koç Erkek Öğrenci Yurdu'nda kaç kişi barınıyor? Beklenen: 240. Gelen: ANAHTAR: 200
- **MU-09** Marmara Üniversitesi yurtlarına başvuracak öğrenciler kaç yaşını doldurmamış olmalıdır? Beklenen: 30|otuz. Gelen: ANAHTAR: 35
- **KU-09** Koç Üniversitesi Öğrenci Merkezi'ndeki yemekhane kaç kişiliktir? Beklenen: 600. Gelen: ANAHTAR satırı yok
- **YTU-10** YTÜ'de zorunlu İngilizce hazırlık öğretimi hangi kampüste yapılıyor? Beklenen: Davutpaşa. Gelen: ANAHTAR satırı yok
- **HU-10** Hacettepe Üniversitesi kütüphanelerinde lisans öğrencileri kitapları kaç gün süreyle ödünç alabilir? Beklenen: 30|otuz. Gelen: ANAHTAR satırı yok
- **HU-11** Hacettepe Üniversitesi kütüphanelerinde ayırtılmamış bir kitabın süresi kaç kez uzatılabilir? Beklenen: 2|iki. Gelen: ANAHTAR: 1
- **MU-13** Marmara Üniversitesi kütüphanesinde hangi otomasyon sistemi kullanılıyor? Beklenen: YORDAM. Gelen: ANAHTAR satırı yok
- **KU-13** Koç Üniversitesi eğitim ücreti kredi kartına en fazla kaç taksitle ödenebilir? Beklenen: 8|sekiz. Gelen: ANAHTAR: 1
- **AU-14** Ankara Üniversitesi Bilgisayar Mühendisliği'nde Donanım Anabilim Dalı Başkanı kimdir? Beklenen: Bostancı. Gelen: ANAHTAR satırı yok
- **ITU-15** İTÜ'de lisans hazırlığı geçmek için İTÜ YDY Yeterlik sınavından en az kaç puan gerekir? Beklenen: 60. Gelen: ANAHTAR satırı yok
- **BILKENT-15** Bilkent Bilgisayar Mühendisliği'nde her yaz stajı en az kaç hafta sürmelidir? Beklenen: 4|dört. Gelen: ANAHTAR satırı yok
- **ITU-17** İTÜ Bilgisayar ve Bilişim Fakültesi'nin dekanı kimdir? Beklenen: Zaim. Gelen: ANAHTAR satırı yok
- **KU-18** Koç Üniversitesi'nde İngilizce hazırlığı geçmek için YDS veya e-YDS'den en az kaç puan gerekir? Beklenen: 80. Gelen: ANAHTAR satırı yok
- **ITU-19** İTÜ Bilgisayar ve Bilişim Fakültesi'nde kaç lisans programı vardır? Beklenen: 4|dört. Gelen: ANAHTAR: 5
- **BOUN-19** Boğaziçi Üniversitesi Yönetim Bilişim Sistemleri bölüm başkanı kimdir? Beklenen: Mehmet Nafiz Aydın|Mehmet N Aydın. Gelen: ANAHTAR: Prof. Dr. Bilgin Metin
- **YTU-20** YTÜ Bilgisayar Mühendisliği Bölümü'nün kendi sitesine göre bölümde kaç öğretim üyesi var? Beklenen: 21. Gelen: ANAHTAR satırı yok
- **HU-20** Hacettepe Bilgisayar Mühendisliği'nde Yapay Zeka Anabilim Dalı Başkanı kimdir? Beklenen: Sezer. Gelen: ANAHTAR: ebru[at]hacettepe.edu.tr

Tarih: 2026-12-25 04:17 · Model: gemini-3.8-flash
