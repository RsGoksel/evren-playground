# EVREN Playground

[![CI](https://github.com/RsGoksel/evren-playground/actions/workflows/ci.yml/badge.svg)](https://github.com/RsGoksel/evren-playground/actions/workflows/ci.yml) [![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/KadirGkselGndz.evren-playground?label=VS%20Code)](https://marketplace.visualstudio.com/items?itemName=KadirGkselGndz.evren-playground)

EVREN LLM API için bilgisayarınızda çalışan, Google AI Studio benzeri bir deneme arayüzü. Kendi EVREN anahtarınızı girersiniz; modelleri sohbette dener, yan yana karşılaştırır, OCR ve ses modellerini kullanırsınız. İsteğin bütün ayarları ve maliyeti tek ekranda görünür.

> Resmi olmayan, açık kaynaklı bir topluluk aracıdır. EVREN ile bağlantısı yoktur.

![Üç model aynı soruyu yanıtlıyor; üstte bekleme ve yazma sürelerini gösteren yarış tablosu](docs/screenshots/karsilastirma.png)

## Hızlı başlangıç

[Node.js](https://nodejs.org/) 20 veya üzeri ve bir EVREN API anahtarı yeterli ([evren.ssyz.org.tr/api-keys](https://evren.ssyz.org.tr/api-keys), sınıf: "LLM Çıkarım").

```bash
npx https://github.com/RsGoksel/evren-playground/releases/latest/download/evren-playground.tgz
```

Komut son sürümü GitHub'dan indirir, yerel sunucuyu başlatır ve tarayıcıda `http://localhost:5173` adresini açar. Port doluysa sıradaki boş portu kullanır. Seçenekler: `--port 6000`, `--no-open`. Durdurmak için `Ctrl+C`.

Kaynaktan çalıştırmak için:

```bash
git clone https://github.com/RsGoksel/evren-playground.git
cd evren-playground
npm install
npm run build
npm start
```

Geliştirme modu: `npm run dev`. Testler: `npm test`.

## VS Code eklentisi

EVREN modellerini VS Code'un sohbetinde ve ajan modunda kullanmak, Playground'u editörün içinde açmak ve kalan krediyi alt çubukta görmek için eklentiyi kurun:

- Markette: [EVREN Playground (resmi değil)](https://marketplace.visualstudio.com/items?itemName=KadirGkselGndz.evren-playground)
- Komutla: `code --install-extension KadirGkselGndz.evren-playground`

Kaynak kodu ve ayrıntılar: [extension/](extension/).

## Ekran görüntüleri

| | |
|---|---|
| ![Görseldeki tablo düzen bloklarıyla okunmuş; seçili blok görselde işaretli](docs/screenshots/ocr.png) | ![İki seslendirme denemesi, dalga formlu oynatıcılar ve ses ayarları](docs/screenshots/seslendirme.png) |
| **OCR.** Görsel ya da PDF; düzen blokları görselin üzerinde işaretlenir, tablolar tablo olarak gelir. | **Seslendirme.** Dört Türkçe ses, hız ve ses tarifi; okumalar yan yana dinlenir. |
| ![Bir ses kaydının yazıya dökülmüş metni](docs/screenshots/yaziya-dokme.png) | ![Modelin istediği hava_durumu çağrısı ve sonuç kutusu](docs/screenshots/arac-cagirma.png) |
| **Yazıya dökme.** Dosya ya da mikrofon kaydı; düz metin veya SRT altyazı. | **Araç çağırma.** Model fonksiyon çağırır, sonucu siz yazarsınız, model yanıtı tamamlar. |
| ![Kullanıcı mesajı düzenleniyor](docs/screenshots/duzenleme.png) | ![Koyu temada karşılaştırma](docs/screenshots/koyu-karsilastirma.png) |
| **Düzenleme.** Mesajı düzeltip yeniden gönderin; sonraki yanıtlar yeniden üretilir. Başlıkta kesin token sayısı ve maliyet. | **Koyu tema.** Notion'un koyu paleti. |
| ![Kod bloklu bir sohbet ve çalıştırma ayarları](docs/screenshots/sohbet.png) | ![Görsel ile soru: bir ayetin Arapçası ve meali](docs/screenshots/gorsel.png) |
| **Sohbet.** Kod blokları, düşünme bloğu ve parametre paneli. | **Görsel ile soru.** Ayet görseli `gemma-4-31b`'ye soruldu; Arapçasını, suresini ve mealini doğru verdi. |

## Özellikler

### Sürüm 1.3

- **Yeni logo:** EVREN-Hilal ([docs/brand](docs/brand/)).
- **Claude Code düzeninde yazma kutusu:**
  - Araç satırında görsel ekleme, model seçici, düşünme anahtarı, bağlam doluluk halkası ve tahmini maliyet var.
  - `/` ile komutlar: `/yeni`, `/model`, `/düşünme`, `/sistem`, `/kod`, `/indir`, `/karşılaştır`.
  - Boş kutuda ↑ ile önceki mesajlar geri gelir; yanıt yazılırken Esc durdurur.
- **Hilal ve yıldızlı gönder tuşu, mavi çerçeveli yazma kutusu,** seçili menülerde ve mesaj balonlarında renk.
- **Sol kenar çubuğu gizlenebilir** (üst çubuğun solundaki düğme).

### Sürüm 1.2

- **Modelleri karşılaştır:**
  - Aynı istem 2–4 modele aynı anda gider, yanıtlar yan yana akar.
  - Üstteki yarış tablosu her modelin ilk tokene kadar ne kadar beklettiğini ve yanıtı ne kadar sürede yazdığını ortak zaman ekseninde gösterir. Yanında ilk token süresi, hız, toplam süre, çıktı ve maliyet; en iyi değerler işaretli.
  - Ayarlar (sistem talimatı, sıcaklık, düşünme…) bütün sütunlara uygulanır; bir modelin desteklemediği ayar o modele gönderilmez.
  - Bir yanıt tek tıkla sohbete aktarılır ve oradan sürdürülür. Başarısız sütun tek başına yeniden denenir.
  - Hesabın eşzamanlı istek sınırları gözetilir: aynı model ikiden fazla sütundaysa fazlası sıraya girer.
- **OCR ve ses:**
  - **Görselden metin:** `dots-ocr` ve `deepseek-ocr-2`. Görsel ya da çok sayfalı PDF olduğu gibi yüklenir. Düzen blokları görselin üzerinde kutu olarak işaretlenir; listede bir bloğun üzerine gelince görseldeki yeri vurgulanır. Tablolar Markdown tablosuna çevrilir. Panodan yapıştırma desteklenir.
  - **Seslendirme:** `voxcpm2`; Ece, Deniz, Emre, Kaan ve varsayılan ses, 0,25–4 arası hız, İngilizce ses tarifi, seed, MP3 ya da WAV.
  - **Yazıya dökme:** `qwen3-asr-1.7b`; ses dosyası ya da mikrofon kaydı, dil seçimi, terim ipucu, düz metin ya da SRT.
- **Maliyet:**
  - Her yanıtın altında EVREN'in gerçekten tahsil ettiği kredi yazar; sohbetin toplamı başlıkta görünür.
  - Göndermeden önce yazma alanında tahmini maliyet görünür. Tahmin, gerçek tahsilatın liste fiyatına oranından öğrenilir.
  - Bugün harcanan kredi, üst çubuktaki kredi göstergesinin üzerine gelince görünür.
- **Kesin token sayımı:** Bağlam ölçeri, EVREN'in token sayma ucuyla (`/v1/responses/input_tokens`) modelin kendi tokenizer'ına göre sayar. Bu uç ücretsizdir ve kotaya yazılmaz.
- **Düzenleme:** Gönderilmiş bir mesajı düzeltip yeniden gönderin; sonrasındaki yanıtlar yeniden üretilir.
- **Dışa ve içe aktarma:** Sohbeti Markdown ya da JSON (görseller dahil) olarak indirin; JSON dosyasını başka bir tarayıcıda içe aktarın.
- **Araç çağırma ve JSON şeması:** Fonksiyonları JSON ile tanımlayın; model bir aracı çağırınca sonucu siz yazarsınız. Yanıtı bir JSON şemasına uydurmak da mümkündür (`strict`).
- **Tek komutla kurulum:** `npx` ile çalışır; ek bağımlılık kurmaz. Her değişiklik GitHub Actions'ta tip denetimi, testler, derleme ve sunucu duman testinden geçer.

### Sürüm 1.1

- **Görsel ekleme her modelde açık:**
  - Görseller düğmeyle eklenebilir, yapıştırılabilir ya da sürüklenip bırakılabilir.
  - Seçili model görsel almıyorsa uygulama bunu söyler ve tek tıkla görsel destekleyen bir modele geçirir.
- **Görseller kalıcı:** IndexedDB'de saklanır; sayfa yenilense de sohbette kalır.
- **Büyük görseller küçültülür:** Uzun kenarı 2048 pikseli aşan ya da 4 MB'tan büyük görseller tarayıcıda küçültülür. Küçük görseller olduğu gibi gönderilir; ince yazılar bozulmaz.
- **Kod blokları:** Dil etiketi, "Kopyala" düğmesi, sık kullanılan 21 dil için sözdizimi renklendirmesi ve dil belirtilmemiş bloklarda otomatik tanıma.
- **Daha hızlı açılış:** Markdown ve renklendirme ayrı bir parçada, sayfa açıldıktan sonra yüklenir.

### Sürüm 1.0

- **Bütün EVREN sohbet modelleri:** Liste ve yetenekler canlı olarak `/v1/models` adresinden gelir. Her modelin bağlam penceresi, en büyük çıktısı, görsel desteği, düşünme ve efor seviyeleri ile fiyatı görünür.
- **Parametre paneli:** Sıcaklık, top-p, top-k, varlık ve sıklık cezası, çıktı sınırı, seed, durdurma dizileri, düşünme modu ve efor.
- **Yalnızca desteklenen parametreler gönderilir.** Modelin desteklemediği bir ayar devre dışı görünür ve istekte gönderilmez.
- **Bağlam ölçeri:** Sistem talimatı, geçmiş, taslak ve yanıt bütçesinin modelin penceresinde ne kadar yer tuttuğunu gösterir.
- **Akışlı yanıt:** Düşünme metni ayrı ve katlanabilir bir blokta görünür. Her yanıtın altında token sayıları, ilk token süresi ve hız yazar.
- **Canlı kota:** Günlük token, 5 dakikalık pencere, kredi bakiyesi ve eşzamanlı istek sınırı üst çubukta görünür.
- **Kullanım şartları akışı:** Şartları kabul etmemiş bir hesap için metin uygulama içinde gösterilir ve kabul edilebilir.
- **Kodu al:** Geçerli istek curl, Python (`openai` SDK) veya JavaScript koduna çevrilir. Anahtar koda yazılmaz.
- **Kayıt ve tema:** Sohbetler ve ayarlar yalnızca bu tarayıcıda saklanır. Açık ve koyu tema.

## Neden yerel sunucu?

EVREN API tarayıcı isteklerine (CORS) yalnızca birkaç kaynaktan izin veriyor. Bu yüzden GitHub Pages gibi bir adreste duran bir sayfa API'yi doğrudan çağıramaz.

`server.mjs` iki iş yapar:
- derlenmiş arayüzü sunar
- `/evren/v1/*` isteklerini `https://evren-llmapi.ssyz.org.tr/v1/*` adresine iletir

Sunucu yalnızca Node.js'in yerleşik modüllerini kullanır. Geliştirme modunda aynı işi Vite yapar.

## Güvenlik

- **Anahtar:** Yalnızca bu tarayıcıda saklanır ("hatırla" seçilmezse sadece o sekmede). İstek başlığında yerel sunucuya, oradan da yalnızca EVREN'e gider. Hiçbir dosyaya ya da loga yazılmaz.
- **Ağ:** Yerel sunucu yalnızca `127.0.0.1` üzerinde dinler. Yabancı `Host` başlıklarını reddeder; bu, DNS yeniden bağlama (DNS rebinding) saldırılarına karşı korur.
- **İçerik güvenlik politikası:** Sayfaya sıkı bir CSP uygulanır; sayfa yalnızca kendi kaynağına bağlanabilir.
- **Model çıktısı:** Markdown olarak gösterilir. Ham HTML çalıştırılmaz, dış görseller yüklenmez. OCR'nin HTML tabloları metin olarak ayrıştırılıp Markdown tablosuna çevrilir.
- **Mikrofon:** Yalnızca "Mikrofonla kaydet" düğmesine basınca açılır; kayıt bitince kapanır. Kayıt yalnızca yazıya dökmek için EVREN'e gönderilir.

## EVREN'e özgü notlar

28 ve 29 Kasım 2026'da yapılan ölçümlere dayanır:

- **Düşünmeyi kapatmak:** `"thinking": false` gönderin. `{"type": "disabled"}` biçimi GLM ve DeepSeek'te etkisizdir, Qwen'de 400 hatası verir.
- **Efor değerleri:**
  - `glm-5.3` ve `deepseek-v4.1-flash`: `none`, `low`, `high`, `xhigh`, `max`. `medium` değeri `high`, `minimal` değeri `low` olarak uygulanır.
  - `qwen3.8-flash-next`: yalnızca `none`, `low`, `medium`, `xhigh`.
  - Bilinmeyen modellerde geçerli değerler, 400 hata mesajından otomatik öğrenilir.
- **`max_tokens`:** Düşünme ve yanıt aynı bütçeyi paylaşır. Düşünen modellerde en az 2048 önerilir.
- **Eşzamanlı istek:** Hesap başına 8, model başına 2 (`/v1/quota`). Model doluyken `503 model_capacity_exhausted` döner; birkaç saniye sonra yeniden denemek çoğu zaman yeter.
- **OCR (`/v1/ocr`):** Çok parçalı yüklemede `file` ve `model` alanları; `layout=true` her sayfa için piksel koordinatlı bloklar döndürür. PDF de kabul edilir. Tablolar HTML, `dots-ocr`'da formüller LaTeX gelir. Blok kategorileri modele göre değişir (`Section-header` ve `sub_title` gibi).
- **Yazıya dökme (`/v1/audio/transcriptions`):** `qwen3-asr-1.7b` `json`, `text` ve `srt` verir; `verbose_json` ve `diarized_json` desteklenmez. Tarayıcının kayıt biçimi (WebM/Opus) kabul edilir.
- **Seslendirme (`/v1/audio/speech`):** `voxcpm2`; sesler `ece`, `deniz`, `emre`, `kaan`, `default`. Ses tarifi (`instructions`) İngilizce yazılır. Aynı istek ve seed aynı sesi verir.
- **Görsel modelleri:** 29.11.2026'da aynı ayet görseli ([docs/screenshots/ornek-ayet.png](docs/screenshots/ornek-ayet.png), İnşirah 5) dört görsel modeline soruldu. Uygulama görsel önerisini bu sıraya göre yapar.

  | Model | Arapça, sure ve meal | Süre |
  |---|---|---|
  | `gemma-4-31b` | doğru | 23 sn |
  | `deepseek-v4.1-flash` | doğru | 39 sn |
  | `qwen3.8-flash-next` | doğru | 64 sn |
  | `qwen3-vl-30b` | yanlış (sureyi "Şems 9" sandı, şeddeyi kaçırdı) | 183 sn |
- **Fiyat ve kota (10.12.2026):** Ücretsiz dönem 1 Aralık 2026'da bitti; istekler artık hesabın kredisinden (CR) düşüyor. `/v1/models` fiyatları token başınadır, ama tahsilat bu liste fiyatının **2 katı** çıkıyor (`deepseek-v4.1-flash` ve `glm-5.3`'te ölçüldü; tahsilat 0,0001 CR'ye yuvarlanıyor). Uygulama bu oranı gerçek tahsilattan öğrenir. 1 milyon token için gerçek maliyet:

  | Model | Girdi | Çıktı |
  |---|---|---|
  | `deepseek-v4.1-flash` | 1,13 CR | 4,54 CR |
  | `qwen3.8-flash-next` | 1,13 CR | 3,55 CR |
  | `gemma-4-31b` | 0,76 CR | 2,57 CR |
  | `glm-5.3` | 10,59 CR | 33,27 CR |

  Günlük token sınırı hesap başınadır ve her gün 03:00'te (TSİ) sıfırlanır; bizim hesapta 25 milyon token, 5 dakikalık pencerede 2,5 milyon. Kalan kredi ve kota: `/v1/quota`.

## Yol haritası

- [ ] Responses API ile sunucu tarafı geçmiş (`previous_response_id`)
- [ ] Embedding ve yeniden sıralama (rerank) modelleri için ekran
- [ ] Karşılaştırmada sütun başına ayrı ayar
- [ ] Barındırılan sürüm için EVREN'den CORS izni istemek

## Lisans

MIT
