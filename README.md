# AI Rehberim

YKS adayları için Türkçe üniversite tercih asistanı (BLM9000 bitirme projesi). Sıralamaya göre tercih listesi hazırlar; bölümler, kampüsler, yurtlar ve üniversite yaşamı hakkındaki soruları kaynaklarıyla yanıtlar.

![Kaynaklı yanıt](docs/screenshots/kaynakli-yanit.png)

## Nasıl çalışır?

```mermaid
flowchart LR
    T[Tarayıcı] --> W["Web sitesi<br/>Next.js :3000"]
    W -- "/api" --> B["Arka uç<br/>FastAPI :8000"]
    B --> L[Liste oluşturucu]
    B --> R[Yönlendirici ajan]
    R -- A2A --> Y[YÖK Atlas ajanı]
    R -- A2A --> K["Kampüs/Yurt ajanı<br/>(RAG)"]
    R -- A2A --> I[Web ajanı]
    Y -- MCP --> D[(yok.db)]
    L --> D
    K --> V[(campus.npz)]
    I --> S[Tavily araması]
```

Yönlendirici, soruyu uygun ajanlara dağıtır, ajanları aynı anda çalıştırır ve yanıtları birleştirir. Her yanıtta kaynaklar ve "Bu yanıt nasıl hazırlandı?" bölümünde kullanılan ajanlar ile araçlar görünür.

| Önerideki konu | Projedeki karşılığı |
|---|---|
| MCP | `app/yok/mcp_server.py`: YÖK Atlas verisini sorgulayan araçlar, `/mcp` adresinde |
| RAG | `app/campus/index.py`: kampüs ve yurt metinlerinde anlamsal arama |
| ACP | `app/agents/a2a.py`: ajanlar arası HTTP iletişimi. ACP, A2A protokolüyle birleştiği için A2A kullanıldı |
| Araç çağırma | YÖK ajanı hangi aracı hangi değerlerle çağıracağına kendisi karar verir |
| Çoklu ajan yönlendirme | `app/agents/router.py` |
| Web araması | `app/agents/web_agent.py`: yanıtlar bağlantılarıyla gelir |

Dil modeli Gemini 3.8 Flash'tır (düşük düşünme düzeyi). Tercih listesine girecek bölümleri kod seçer; model yalnızca seçilen bölümleri öğrencinin tercihlerine göre sıralar.

## Kurulum

Gerekenler: [uv](https://docs.astral.sh/uv/) ve Node.js 20.9 veya üstü.

**1. Anahtarlar.** `egitimbackend/.env.example` dosyasını `egitimbackend/.env` adıyla kopyalayıp doldurun.

| Anahtar | Ne için |
|---|---|
| `GOOGLE_API_KEY` | Gemini, zorunlu |
| `TAVILY_API_KEY` | Web araması. Boşsa yalnızca web ajanı çalışmaz |
| `YOK_SUPABASE_URL`, `YOK_SUPABASE_KEY` | Yalnızca YÖK Atlas verisini indirmek için |

**2. Veriler.** Bir kez çalıştırılır. Hazır `yok.db` ve `campus.npz` dosyalarınız varsa `egitimbackend/data/` klasörüne koyup bu adımı atlayabilirsiniz.

```bash
cd egitimbackend
uv sync
uv run python -m app.yok.importer      # YÖK Atlas 2024-2026 -> data/yok.db
uv run python -m app.campus.index      # kampüs ve yurt dizini -> data/campus.npz
```

**3. Çalıştırma.** İki ayrı terminalde:

```bash
cd egitimbackend
uv run uvicorn app.main:app            # http://127.0.0.1:8000
```

```bash
cd egitimfrontend
npm install
npm run dev                            # http://localhost:3000
```

Siteyi açmadan terminalden soru sormak için: `uv run python -m app.cli "İTÜ bilgisayar mühendisliği 2026 sıralaması kaç?"`

## Testler

```bash
cd egitimbackend && uv run pytest                                  # internet ve anahtar gerektirmez
cd egitimfrontend && npx tsc --noEmit && npm run lint && npm run build
```

### Ölçüm sonuçları

25 Aralık 2026, Gemini 3.8 Flash. Karşılaştırma için önceki model de verilmiştir:

| Ölçüm | Hedef | Sonuç | Örnek | Önceki model (3.5 Flash-Lite) |
|---|---|---|---|---|
| Veritabanı doğruluğu | %90 | **%100,0** | 5.000 program | %99,4 |
| Web doğruluğu | %85 | **%87,0** | 200 soru | %84,5 |
| Hız, 5 kullanıcı | – | **%77,0** | 20 tur | %86,4 |
| Hız, 10 kullanıcı | %80 | **%86,6** | 20 tur | %82,5 |

- Yeni model daha doğru ama daha yavaştır: tek isteğin ortalama süresi 1,75 sn'den 6,69 sn'ye çıktı.
- Hız, tek isteğin ortalama süresinin aynı anda gelen isteklerin tamamının bitme süresine (10 kullanıcıda 7,73 sn) oranıdır. Yanıt süresi turdan tura çok değişir (tek kullanıcıda 4,9-13,3 sn); 5 kullanıcıdaki sonucun 10 kullanıcıdakinden düşük çıkması muhtemelen bundandır. Ortalama yerine medyanla 10 kullanıcı sonucu yaklaşık %84'tür. Yalnızca YÖK verisi soruları kullanıldı; web aramalı sorular ölçülmedi.
- Web ölçümünde yönergeler daha önce ilk 50 soruya bakılarak iyileştirildi. Hiç bakılmamış 150 soruda doğruluk %84,0'dır.
- Web sorularının doğru yanıtlarını henüz bir kişi kontrol etmedi. Bu yanıtlar, asistanın da kullandığı Tavily aramasıyla bulundu; sonuç bir miktar iyimser olabilir.

Ayrıntılar: [veritabanı](egitimbackend/evals/reports/db_accuracy.md), [web](egitimbackend/evals/reports/web_accuracy.md), [hız](egitimbackend/evals/reports/speed.md).

Ölçümler arka uç çalışırken yapılır. Yarıda kalan ölçüm aynı komutla kaldığı yerden sürer. Ücretsiz Gemini kotası (dakikada 15, günde 500 istek) tam ölçüme yetmez; ücretli anahtar gerekir.

```bash
cd egitimbackend
uv run python -m evals.db_accuracy run --limit 5000
uv run python -m evals.web_accuracy check      # doğru yanıtlar kaynak sayfalarda duruyor mu?
uv run python -m evals.web_accuracy run            # --grade-only: soru sormadan raporu yeniden yazar
uv run python -m evals.speed --rounds 10
```

## Sınırlar

- Veriler 2024-2026 YÖK Atlas sonuçlarıdır; geçmiş sıralamalar bu yılın sonucunu garanti etmez.
- Özel yetenek sınavıyla öğrenci alan programlar yoktur.
- Kampüs ve yurt metinlerinin tarihi belli değildir. Ücret, kapasite gibi değişen bilgiler bu yüzden web'den aranır.
- Üniversite rehberindeki puan, sıralama ve kontenjanlar 2026 verisidir. Cinsiyet, şehir, lise ve kayıt istatistiklerinin 2026 verisi olmadığı için bunlar daha eski bir yıla aittir.
- Proje tek bilgisayarda gösterim için hazırlanmıştır, internete açık bir hizmet değildir.

## Ekran görüntüleri

| Tercih listesi | Üniversite rehberi |
|---|---|
| ![Tercih listesi](docs/screenshots/tercih-listesi.png) | ![Üniversite rehberi](docs/screenshots/universite-rehberi.png) |
