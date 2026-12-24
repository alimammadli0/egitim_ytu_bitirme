# Veritabanı doğruluğu

**%89,0 doğru, 200 program** (hedef %90,0)

| Sorulan program | Doğru | Yanlış | Yanıtsız | Yanıt alınamayan istek nedeniyle sorulmamış |
|---:|---:|---:|---:|---:|
| 200 | 178 | 0 | 22 | 0 |

Programlar 2026 YÖK Atlas verisinden rastgele seçildi (seed 42, `evals/data/programs_5000.csv`), 10'li gruplar
hâlinde soruldu ve verilen sıralamalar SQL ile karşılaştırıldı.

## Hatalı örnekler

- İSTANBUL OKAN ÜNİVERSİTESİ - Havacılık Yönetimi (204790521): verilen None, doğru 123893
- İSTANBUL 29 MAYIS ÜNİVERSİTESİ - Türk Dili ve Edebiyatı (202210064): verilen None, doğru 43450
- NİĞDE ÖMER HALİSDEMİR ÜNİVERSİTESİ - Türk Dili ve Edebiyatı (108190373): verilen None, doğru 309111
- DOĞU AKDENİZ ÜNİVERSİTESİ (KKTC-GAZİMAĞUSA) - Psikoloji (300190320): verilen None, doğru 954016
- PAMUKKALE ÜNİVERSİTESİ - Ulaştırma ve Trafik Hizmetleri (108690158): verilen None, doğru 1409211
- İSTANBUL SABAHATTİN ZAİM ÜNİVERSİTESİ - Sınıf Öğretmenliği (203211244): verilen None, doğru 189081
- İSTANBUL AREL ÜNİVERSİTESİ - İç Mimarlık (202390829): verilen None, doğru 1001258
- BAHÇEŞEHİR ÜNİVERSİTESİ - İngilizce Öğretmenliği (200511126): verilen None, doğru 63355
- BURDUR MEHMET AKİF ERSOY ÜNİVERSİTESİ - İnternet ve Ağ Teknolojileri (107350966): verilen None, doğru 1432728
- TOKAT GAZİOSMANPAŞA ÜNİVERSİTESİ - Okul Öncesi Öğretmenliği (104310604): verilen None, doğru 19211
- İSTANBUL SAĞLIK VE TEKNOLOJİ ÜNİVERSİTESİ - Beslenme ve Diyetetik (209410021): verilen None, doğru 925239
- İSTİNYE ÜNİVERSİTESİ - Gıda Teknolojisi (208450431): verilen None, doğru 523837
- ÇANAKKALE ONSEKİZ MART ÜNİVERSİTESİ - Yazılım Mühendisliği (102790637): verilen None, doğru 102283
- ATATÜRK ÜNİVERSİTESİ - Gastronomi ve Mutfak Sanatları (101411143): verilen None, doğru 66773
- DÜZCE ÜNİVERSİTESİ - Peyzaj Mimarlığı (103310034): verilen None, doğru 397542
- HAKKARİ ÜNİVERSİTESİ - Tıbbi Laboratuvar Teknikleri (104950299): verilen None, doğru 500658
- HİTİT ÜNİVERSİTESİ - Matematik (105190236): verilen None, doğru 425567
- İSTANBUL MEDİPOL ÜNİVERSİTESİ - Havacılık Yönetimi (203101011): verilen None, doğru 1377788
- BİLECİK ŞEYH EDEBALİ ÜNİVERSİTESİ - Sosyal Hizmetler (101990028): verilen None, doğru 1090647
- İSTANBUL GEDİK ÜNİVERSİTESİ - Tıbbi Görüntüleme Teknikleri (201751068): verilen None, doğru 1212759

Tarih: 2026-12-25 01:26 · Model: gemini-3.5-flash-lite
