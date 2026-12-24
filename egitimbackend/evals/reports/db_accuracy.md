# Veritabanı doğruluğu

**%99,4 doğru, 5000 program** (hedef %90,0)

| Sorulan program | Doğru | Yanlış | Yanıtsız | Yanıt alınamayan istek nedeniyle sorulmamış |
|---:|---:|---:|---:|---:|
| 5000 | 4972 | 14 | 14 | 0 |

Programlar 2026 YÖK Atlas verisinden rastgele seçildi (seed 42, `evals/data/programs_5000.csv`). Bu ölçüm dosyadaki
1-5000 arası programları kapsar. Programlar 10'li gruplar hâlinde soruldu ve verilen sıralamalar SQL ile karşılaştırıldı. Model kotası yüzünden hata veren istekler
değerlendirilmedi, yeniden soruldu.

## Hatalı örnekler

- İSTANBUL OKAN ÜNİVERSİTESİ - Havacılık Yönetimi (204790521): verilen None, doğru 123893
- İSTANBUL 29 MAYIS ÜNİVERSİTESİ - Türk Dili ve Edebiyatı (202210064): verilen None, doğru 43450
- ATATÜRK ÜNİVERSİTESİ - Halkla İlişkiler ve Tanıtım (Açıköğretim) (101490691): verilen None, doğru 954664
- HOCA AHMET YESEVİ ULUSLARARASI TÜRK-KAZAK ÜNİVERSİTESİ (TÜRKİSTAN-KAZAKİSTAN) - Tarih Öğretmenliği (403990060): verilen None, doğru 126813
- İSTANBUL GELİŞİM ÜNİVERSİTESİ - Havacılık Yönetimi (202790577): verilen 97794, doğru 139192
- BURDUR MEHMET AKİF ERSOY ÜNİVERSİTESİ - Çocuk Gelişimi (107390141): verilen None, doğru 263408
- İSTANBUL GELİŞİM ÜNİVERSİTESİ - Akıllı Altyapılar Teknikerliği (202791096): verilen None, doğru 677055
- HALİÇ ÜNİVERSİTESİ - Moleküler Biyoloji ve Genetik (201990476): verilen 782430, doğru 997193
- İSTANBUL SAĞLIK VE TEKNOLOJİ ÜNİVERSİTESİ - Kimya Mühendisliği (209410208): verilen 211042, doğru 190031
- TÜRK HAVA KURUMU ÜNİVERSİTESİ - Sivil Hava Ulaştırma İşletmeciliği (205750168): verilen 364553, doğru 790393
- BAŞKENT ÜNİVERSİTESİ - İşletme (200611849): verilen 64912, doğru 35190
- BATMAN ÜNİVERSİTESİ - Çocuk Gelişimi (101790121): verilen None, doğru 1055054
- ANKARA ÜNİVERSİTESİ - Matematik (101111367): verilen 115534, doğru 101421
- İSTANBUL AYDIN ÜNİVERSİTESİ - İç Mimarlık (202412791): verilen None, doğru 186340
- İSTANBUL TOPKAPI ÜNİVERSİTESİ - Yeşil ve Ekolojik Bina Teknikerliği (205090758): verilen None, doğru 746664
- İSTANBUL GELİŞİM ÜNİVERSİTESİ - Grafik Tasarımı (202790084): verilen None, doğru 258969
- DOĞU AKDENİZ ÜNİVERSİTESİ (KKTC-GAZİMAĞUSA) - Arka-Yüz Yazılım Geliştirme (300100101): verilen None, doğru 1306699
- İSTANBUL GELİŞİM ÜNİVERSİTESİ - Fizyoterapi ve Rehabilitasyon (202790535): verilen 190593, doğru 194715
- İSTANBUL ESENYURT ÜNİVERSİTESİ - Sivil Havacılık Kabin Hizmetleri (207550751): verilen 1567044, doğru 472210
- YÜKSEK İHTİSAS ÜNİVERSİTESİ - Tıbbi Dokümantasyon ve Sekreterlik (207950014): verilen 935373, doğru 347798

Tarih: 2026-12-25 02:41 · Model: gemini-3.5-flash-lite
