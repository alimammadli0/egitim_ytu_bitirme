# Web ve kampüs yanıtlarının doğruluğu

**%84,5**, 110 soru, hedef %85,0. Yanıtlanamayan istek: 90. Bunlar yanlış sayılırsa: %46,5.

- Geliştirme sırasında hiç bakılmamış sorular: %78,7 (61). Yönergeler ilk 50 sorunun yanıtlarına bakılarak iyileştirildi.
- Bir kişinin kontrol ettiği sorular: –
- Henüz kontrol edilmemiş sorular: %84,5 (110)
- En az bir web bağlantısı içeren yanıtlar: %94,5
- Kullanılan araçlar: search_campus (4), web_search (107)

Sorular ve doğru yanıtlar üniversitelerin resmî sayfalarından toplandı. Sayfalar, asistanın da kullandığı Tavily aramasıyla bulundu; bu yüzden sonuç bir miktar iyimser olabilir. Model yanıtın sonuna bir ANAHTAR satırı yazar ve yalnızca bu satır karşılaştırılır.

| Üniversite | Doğruluk (soru) |
|---|---|
| Ankara | %81,8 (11) |
| Bilkent | %72,7 (11) |
| Boğaziçi | %87,5 (8) |
| Ege | %90,9 (11) |
| Hacettepe | %70,0 (10) |
| Koç | %91,7 (12) |
| Marmara | %90,9 (11) |
| ODTÜ | %90,9 (11) |
| YTÜ | %76,9 (13) |
| İTÜ | %91,7 (12) |

| Konu | Doğruluk (soru) |
|---|---|
| ders programı | %66,7 (3) |
| hazırlık | %50,0 (4) |
| kampüs | %93,3 (15) |
| kütüphane | %83,3 (18) |
| tarihçe | %92,9 (14) |
| yemekhane | %75,0 (4) |
| yurt | %80,6 (31) |
| ücret | %90,5 (21) |

## Yanlış yanıtlar

- **ITU-01** İTÜ öğrenci yurtlarının toplam kapasitesi kaç kişidir? Beklenen: 5235. Gelen: ANAHTAR: 5300
- **EGE-01** Ege Üniversitesi Öğrenci Köyü'nün öğrenci kapasitesi kaçtır? Beklenen: 1776. Gelen: ANAHTAR: 2268
- **BILKENT-03** Bilkent Merkez Kampüs yurtlarında özel banyolu çift kişilik odanın 2026-2027 bahar yarıyılı kişi başı ücreti kaç TL'dir? Beklenen: 210870. Gelen: ANAHTAR: 82.108,70 TL
- **BILKENT-04** Bilkent Doğu Kampüs yurtlarında standart tek kişilik odanın 2026-2027 bahar yarıyılı ücreti kaç TL'dir? Beklenen: 166675. Gelen: ANAHTAR: 24.166,675 TL
- **BOUN-07** Boğaziçi Üniversitesi YADYOK Kütüphanesi hangi kampüstedir? Beklenen: Anadolu Hisarı|Anadoluhisarı. Gelen: ANAHTAR satırı yok
- **AU-07** Ankara Üniversitesi Cumhuriyet Öğrenci Evi kaç öğrenciye barınma olanağı sağlıyor? Beklenen: 216. Gelen: ANAHTAR: 186
- **YTU-08** YTÜ Davutpaşa Kampüsü'ndeki tarihi kışlanın mimarının kim olduğu tahmin ediliyor? Beklenen: Balyan. Gelen: ANAHTAR: II. Mahmud dönemi askerî reformları
- **HU-08** Hacettepe Üniversitesi Beytepe Kız Öğrenci Yurdu hangi öğrenci kasabasında yer alır? Beklenen: Süleyman Sağlam. Gelen: ANAHTAR: Beytepe Kampüsü
- **BILKENT-08** Bilkent Üniversitesi yurtları kaç binadan oluşuyor? Beklenen: 25. Gelen: ANAHTAR: 26
- **ODTU-09** ODTÜ'de öğretime ilk açılan bölüm hangisidir? Beklenen: Mimarlık. Gelen: ANAHTAR: Şehir ve Bölge Planlama
- **HU-09** Hacettepe Üniversitesi kütüphanelerinden lisans öğrencileri kaç kitap ödünç alabilir? Beklenen: 10|on. Gelen: ANAHTAR: Belirtilmemiş
- **MU-09** Marmara Üniversitesi yurtlarına başvuracak öğrenciler kaç yaşını doldurmamış olmalıdır? Beklenen: 30|otuz. Gelen: ANAHTAR: 35
- **KU-09** Koç Üniversitesi Öğrenci Merkezi'ndeki yemekhane kaç kişiliktir? Beklenen: 600. Gelen: ANAHTAR satırı yok
- **YTU-10** YTÜ'de zorunlu İngilizce hazırlık öğretimi hangi kampüste yapılıyor? Beklenen: Davutpaşa. Gelen: ANAHTAR satırı yok
- **AU-10** Ankara Üniversitesi Bilgisayar Mühendisliği'nde 2013 ve sonrası girişli öğrencilerin zorunlu stajı kaç iş günüdür? Beklenen: 30|otuz. Gelen: ANAHTAR: 30 iş günü (tek staj için) veya en az 40 iş günü (iki farklı staj için)
- **YTU-11** YTÜ'de İngilizce hazırlıktan muaf olmak için TOEFL iBT sınavından en az kaç puan gerekir (İngilizce Öğretmenliği dışındaki programlar)? Beklenen: 72. Gelen: ANAHTAR: 50
- **HU-11** Hacettepe Üniversitesi kütüphanelerinde ayırtılmamış bir kitabın süresi kaç kez uzatılabilir? Beklenen: 2|iki. Gelen: ANAHTAR: 1 kez

Tarih: 2026-12-25 02:26 · Model: gemini-3.5-flash-lite
