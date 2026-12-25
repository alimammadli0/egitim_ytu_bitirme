# Veritabanı doğruluğu

**%100,0 doğru, 5000 program** (hedef %90,0)

| Sorulan program | Doğru | Yanlış | Yanıtsız | Yanıt alınamayan istek nedeniyle sorulmamış |
|---:|---:|---:|---:|---:|
| 5000 | 5000 | 0 | 0 | 0 |

Programlar 2026 YÖK Atlas verisinden rastgele seçildi (seed 42, `evals/data/programs_5000.csv`). Bu ölçüm dosyadaki
1-5000 arası programları kapsar. Programlar 10'li gruplar hâlinde soruldu ve verilen sıralamalar SQL ile karşılaştırıldı. Model kotası yüzünden hata veren istekler
değerlendirilmedi, yeniden soruldu.

## Hatalı örnekler

Yok.

Tarih: 2026-12-25 04:20 · Model: gemini-3.8-flash
