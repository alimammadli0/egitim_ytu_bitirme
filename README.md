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

Dil modeli Gemini 3.5 Flash-Lite'tır. Tercih listesindeki bölümleri model değil, kod seçer.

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

25 Aralık 2026, Gemini 3.5 Flash-Lite:

| Ölçüm | Hedef | Sonuç | Örnek |
|---|---|---|---|
| Veritabanı doğruluğu | %90 | **%99,4** | 5.000 program |
| Web doğruluğu | %85 | **%84,5** | 200 soru |
| Hız, 5 kullanıcı | – | **%86,4** | 20 tur |
| Hız, 10 kullanıcı | %80 | **%82,5** | 20 tur |

- Web doğruluğu hedefin bir yanıt altındadır: 200 sorunun 169'u doğru, hedef 170.
- Web ölçümünde yönergeler ilk 50 soruya bakılarak iyileştirildi. Hiç bakılmamış 150 soruda doğruluk %82,0'dır. İlk 110 yanıt, son düzeltmelerden önceki sürümle toplandı.
- Web sorularının doğru yanıtlarını henüz bir kişi kontrol etmedi. Bu yanıtlar, asistanın da kullandığı Tavily aramasıyla bulundu; sonuç bir miktar iyimser olabilir.
- Hız, tek isteğin ortalama süresinin (1,75 sn) aynı anda gelen isteklerin tamamının bitme süresine (10 kullanıcıda 2,12 sn) oranıdır. Yalnızca YÖK verisi soruları kullanıldı; web aramalı sorular ölçülmedi.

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
- Üniversite rehberindeki ayrıntılı bölüm sayfaları 2024 verisini kullanır.
- Proje tek bilgisayarda gösterim için hazırlanmıştır, internete açık bir hizmet değildir.

## Ekran görüntüleri

| Tercih listesi | Üniversite rehberi |
|---|---|
| ![Tercih listesi](docs/screenshots/tercih-listesi.png) | ![Üniversite rehberi](docs/screenshots/universite-rehberi.png) |
