# Veritabanı doğruluğu

**%99,0 doğru, 200 program** (hedef %90,0)

| Sorulan program | Doğru | Yanlış | Yanıtsız | Yanıt alınamayan istek nedeniyle sorulmamış |
|---:|---:|---:|---:|---:|
| 200 | 198 | 0 | 2 | 0 |

Programlar 2026 YÖK Atlas verisinden rastgele seçildi (seed 42, `evals/data/programs_5000.csv`). Bu ölçüm dosyadaki
1-200 arası programları kapsar. Programlar 10'li gruplar hâlinde soruldu ve verilen sıralamalar SQL ile karşılaştırıldı. Model kotası yüzünden hata veren istekler
değerlendirilmedi, yeniden soruldu.

## Hatalı örnekler

- İSTANBUL OKAN ÜNİVERSİTESİ - Havacılık Yönetimi (204790521): verilen None, doğru 123893
- İSTANBUL 29 MAYIS ÜNİVERSİTESİ - Türk Dili ve Edebiyatı (202210064): verilen None, doğru 43450

Tarih: 2026-12-25 02:26 · Model: gemini-3.5-flash-lite
