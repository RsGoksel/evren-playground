# EVREN Playground

[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/KadirGkselGndz.evren-playground?label=VS%20Code)](https://marketplace.visualstudio.com/items?itemName=KadirGkselGndz.evren-playground)

EVREN yapay zekâ modelleri için bilgisayarınızda çalışan bir deneme arayüzü ve VS Code eklentisi. Kendi EVREN API anahtarınızla:
- modellerle sohbet edersiniz,
- aynı soruyu birden çok modele sorup yanıtları yan yana karşılaştırırsınız,
- görselden ve PDF'ten metin çıkarır, metni seslendirir, ses kaydını yazıya dökersiniz.

İsteğin bütün ayarları, bağlam penceresinin doluluğu ve maliyeti tek ekranda görünür.

> Resmi olmayan, ücretsiz bir topluluk aracıdır. EVREN ve Savunma Sanayii Başkanlığı ile bağlantısı yoktur.

![Sohbet ekranı: solda sohbetler, ortada konuşma ve yazma kutusu, sağda çalıştırma ayarları](docs/screenshots/sohbet.png)

## Kurulum

Kurulum, API anahtarının alınması ve nereye girileceği [SETUP.md](SETUP.md) dosyasında anlatılıyor:
- [Tarayıcı uygulaması](SETUP.md#1-tarayıcı-uygulaması)
- [VS Code eklentisi](SETUP.md#2-vs-code-eklentisi) ([Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=KadirGkselGndz.evren-playground))
- [Sorun giderme](SETUP.md#sorun-giderme)

## Kullanım

### Ekranın düzeni

- **Üst çubuk:**
  - **Göstergeler:** günlük token, 5 dakikalık pencere, kalan kredi, eşzamanlı istek.
  - **Düğmeler:** tema (açık, koyu, sistem) ve anahtarı değiştirme.
  - **Kenar çubuğu:** soldaki düğme sol kenar çubuğunu gizler ve açar.
- **Sol kenar çubuğu:**
  - **Yeni sohbet**, **Modelleri karşılaştır**, **OCR ve ses**.
  - **Sohbetler:** kayıtlı sohbetlerin listesi. Sohbetler yalnızca bu tarayıcıda saklanır.
  - **Tümünü dışa aktar / İçe aktar:** bütün sohbetleri JSON dosyası olarak alır ya da geri yükler.
- **Orta alan:**
  - **Konuşma:** düşünme metni katlanabilir bir blokta görünür; kod blokları renklidir ve tek tıkla kopyalanır.
  - **Her yanıtın altında:** girdi, çıktı ve düşünme token'ı, ilk token süresi, hız, süre ve tahsil edilen kredi yazar.
  - **Başlık:** bağlam ölçeri ve sohbetin toplam maliyeti. **⋯** menüsü sohbeti Markdown ya da JSON olarak indirir.
  - **Kendi mesajlarınız:** üzerine gelince çıkan **Düzenle** ile düzeltip yeniden gönderebilirsiniz.
- **Sağ panel:** çalıştırma ayarları (aşağıda).

### Yazma kutusu

Yazma kutusunun altındaki araç satırı:

| Öğe | Ne yapar |
|---|---|
| **+** | Menüyü açar: **Bilgisayardan yükle**, **Ön istem**, **Sohbeti sıkıştır** (aşağıda). |
| Model seçici | Sohbetin modelini değiştirir. |
| **Düşünme açık / kapalı** | Modelin önce düşünüp sonra yanıt vermesini açar ya da kapatır. Kapalıyken yanıt daha hızlı gelir ve daha az token harcanır. |
| Bağlam halkası | Konuşmanın, modelin bağlam penceresinin ne kadarını doldurduğunu gösterir. Üzerine gelince ayrıntı çıkar. Yüzde 85'i geçince kırmızıya döner. |
| Tahmini maliyet | Gönderince en çok kaç kredi harcanabileceği. |
| Gönder | Hilal ve yıldızlı düğme. Yanıt yazılırken durdurma düğmesine döner. |

![+ menüsü: Bilgisayardan yükle, Ön istem, Sohbeti sıkıştır](docs/screenshots/arti-menu.png)

- **Bilgisayardan yükle:** Görsel ya da metin dosyası ekler: kod, Markdown, CSV, JSON, YAML, log… Dosyayı yapıştırabilir ya da sürükleyip bırakabilirsiniz.
  - Metin dosyası mesajın sonuna kod bloğu olarak eklenir. Mesajda dosya adı görünür; tıklayınca içeriği açılır.
  - Dosya başına en çok 200 KB, mesaj başına 10 dosya. PDF için **OCR ve ses** ekranını kullanın.
  - Model görsel almıyorsa uygulama görsel alan bir modele geçmeyi önerir.

`/` yazınca komut menüsü açılır:

![Komut menüsü](docs/screenshots/komutlar.png)

| Komut | Ne yapar |
|---|---|
| `/yeni` | Yeni sohbet başlatır. |
| `/model deepseek` | Modeli değiştirir; adın başı yeter. |
| `/düşünme aç`, `/düşünme kapat` | Düşünmeyi açar ya da kapatır. |
| `/sistem Türkçe ve kısa yanıtla` | Sistem talimatını ayarlar. Boş bırakılırsa temizler. |
| `/sıkıştır`, `/sıkıştır kod kısmına odaklan` | Sohbeti özetleyip bağlamı boşaltır. `/compact` da çalışır. |
| `/önistem` | Ön istemi düzenler. `/önistem <metin>` doğrudan kaydeder. |
| `/kod` | Bu isteği curl, Python (`openai` SDK) ya da JavaScript koduna çevirir. Anahtar koda yazılmaz. |
| `/indir` | Sohbeti Markdown olarak indirir. |
| `/karşılaştır` | Modelleri karşılaştır ekranına geçer. |

Kısayollar:
- **Enter** gönderir, **Shift+Enter** yeni satır açar.
- Kutu boşken **↑** önceki mesajları sırayla getirir.
- Yanıt yazılırken **Esc** durdurur.
- Komut menüsünde **Tab** komutu tamamlar.

### Ön istem

Kendinizi her sohbette yeniden anlatmamak için: **+** menüsünden **Ön istem**'i seçin ya da `/önistem` yazın.

![Ön istem penceresi](docs/screenshots/on-istem.png)

- Ön istem her istekte, sohbetin kendi sistem talimatından önce modele gider. Bütün sohbetlerde ve **Modelleri karşılaştır** ekranında geçerlidir.
- Kim olduğunuzu, ne üzerinde çalıştığınızı ya da yanıtları nasıl istediğinizi yazın.
- Her isteğin girdisine eklendiği için kısa tutun; pencerede kaç token tuttuğu yazar.
- Bu tarayıcıda (VS Code'da eklentinin deposunda) saklanır. Kaldırmak için pencerede **Ön istemi kaldır**.

### Sohbeti sıkıştırma

Claude Code'daki `/compact` gibi. Uzun bir sohbette bağlam dolunca ya da maliyeti düşürmek için **+** menüsünden **Sohbeti sıkıştır**'ı seçin ya da `/sıkıştır` yazın.

![Sıkıştırılmış sohbet: özet kartı ve özetten sonraki soru](docs/screenshots/sikistir.png)

- Model o ana kadarki konuşmayı özetler: amaç, kararlar, sonuçlar, kodun son hâli, açık sorular. Özetleme isteğinde düşünme kapalıdır ve en çok 4096 token yazılır.
- Bundan sonra modele eski mesajlar yerine yalnız özet gider. Eski mesajlar silinmez; **Sıkıştırılan N mesaj** başlığının altında durur.
- Özette neyin korunacağını siz de söyleyebilirsiniz: `/sıkıştır kod kısmına odaklan`.
- **Geri al** özeti siler; sıkıştırılan mesajlar yeniden modele gider.
- Bağlam penceresinin yüzde 80'i dolunca yazma kutusunun üstünde sıkıştırma önerisi çıkar.

### Çalıştırma ayarları

<img src="docs/screenshots/ayarlar.png" alt="Çalıştırma ayarları paneli" width="340" align="right">

Sağ paneldeki ayarlar seçili sohbete uygulanır. Seçili modelin desteklemediği bir ayar soluk görünür, nedeni altında yazar ve istekte gönderilmez.

| Ayar | Ne yapar |
|---|---|
| **Model** | Kullanılacak model. Altındaki kartta bağlam penceresi, en büyük çıktı, görsel desteği, düşünme ve efor seviyeleri, araç çağırma ve 1M token fiyatı yazar. |
| **Sistem talimatı** | Modelin rolü, üslubu ve kuralları. |
| **Sıcaklık** | Düşük değer tutarlı, yüksek değer çeşitli yanıt verir. Boşsa model varsayılanı kullanılır. |
| **Çıktı sınırı** | Yanıt başına en çok token. Düşünme ve yanıt bu bütçeyi paylaşır; düşünürken en az 2048 önerilir. |
| **Düşünme modu** | Varsayılan, açık ya da kapalı. |
| **Efor** | Düşünmenin derinliği (`none` … `max`). Modele göre geçerli değerler değişir; yalnızca geçerli olanlar gösterilir. |
| **Yapılandırılmış çıktı** | Metin, JSON ya da verdiğiniz şemaya uyan JSON. |
| **Araç çağırma** | Fonksiyonları JSON ile tanımlarsınız. Model bir aracı çağırınca sonucu siz yazarsınız, model yanıtı tamamlar. |
| **Gelişmiş ayarlar** | Top-p, top-k, varlık ve sıklık cezası, seed, durdurma dizileri. |

Panelin altındaki **Kodu al**, isteği koda çevirir. **Ayarları sıfırla** varsayılanlara döner.

<br clear="right">

### Modelleri karşılaştır

![Üç model aynı soruyu yanıtlıyor; üstte süre tablosu](docs/screenshots/karsilastirma.png)

- Aynı istem 2–4 modele aynı anda gider, yanıtlar yan yana akar. **Model ekle** ile sütun eklenir; her sütunun başında model seçilir.
- Üstteki tabloda her model için bir şerit vardır. Açık kısım ilk tokene kadar beklemeyi, koyu kısım yazmayı gösterir. Yanında ilk token süresi, hız, toplam süre, çıktı ve maliyet yazar; her sütunun en iyi değeri işaretlenir.
- Sağ panel bu ekranda **Ortak ayarlar** olur ve bütün sütunlara uygulanır.
- Bir yanıtı **Sohbete aktar** ile sohbete taşıyıp o modelle devam edebilirsiniz. Başarısız sütun **Yeniden dene** ile tek başına tekrarlanır.

### OCR ve ses

| | |
|---|---|
| ![Görselden metin: tablolu belge bloklarıyla okunmuş](docs/screenshots/ocr.png) | ![Seslendirme: iki okuma ve ses ayarları](docs/screenshots/seslendirme.png) |

- **Görselden metin:** Görsel ya da PDF yükleyin (yapıştırma ve sürükleme de olur), **Metni çıkar**'a basın.
  - **Düzen blokları** açıksa metin başlık, paragraf ve tablo bloklarına ayrılır; listede bir bloğun üzerine gelince görseldeki yeri vurgulanır.
  - Tablolar tablo olarak gelir. Sonucu kopyalayabilir ya da Markdown olarak indirebilirsiniz.
- **Seslendirme:** Metni yazın, sağ panelden sesi (Ece, Deniz, Emre, Kaan), hızı ve isterseniz İngilizce ses tarifini seçin. Her üretim ayrı bir okuma olarak listelenir; okumaları yan yana dinleyip indirebilirsiniz.
- **Yazıya dökme:** Ses dosyası yükleyin ya da **Mikrofonla kaydet**'e basın. Çıktı düz metin ya da zaman damgalı SRT altyazı olabilir.

### Koyu tema

![Koyu temada sohbet](docs/screenshots/koyu-tema.png)

Üst çubuktaki güneş/ay düğmesi açık, koyu ve sistem teması arasında geçiş yapar.

## VS Code eklentisi

[Visual Studio Marketplace'te EVREN Playground](https://marketplace.visualstudio.com/items?itemName=KadirGkselGndz.evren-playground). Kurulum ve anahtar: [SETUP.md](SETUP.md#2-vs-code-eklentisi).

![VS Code: solda dosya, sağda EVREN Playground paneli, alt çubukta kota](docs/screenshots/vscode-panel.png)

- **Sohbet ve ajan modu:** EVREN modelleri VS Code'un model seçicisinde görünür. Araç çağırma ile dosya okuyup düzenleyebilir, terminal komutu çalıştırabilir. Görsel alan modellere ekran görüntüsü gönderebilirsiniz.
- **Playground paneli:** Sağ üstteki EVREN simgesi ya da **EVREN: Playground'u aç** komutu, bu arayüzün tamamını editörün içinde açar. Panel anahtarı hiç görmez; istekler eklenti üzerinden gider.
- **Editöre ekle:** Paneldeki her kod bloğunun üstünde bir **Editöre ekle** düğmesi var. Kod, en son çalıştığınız dosyada imlecin olduğu yere eklenir; seçili metin varsa onun yerine geçer.
- **Sohbet geçmişi:** Paneldeki sohbetler ve ayarlar VS Code kapanıp açılınca da kalır.
- **Birden çok sekme:** Playground sekmesi açıkken sağ üstteki EVREN simgesi yeni bir sekme açar (Claude Code'daki gibi). Komut paletinde: **EVREN: Yeni Playground sekmesi**. Sekmeler aynı sohbet geçmişini paylaşır; bir sekmede açılan sohbet, öbür sekmede yeniden açılınca görünür.

![VS Code: iki Playground sekmesi ve sağ üstte EVREN simgesi](docs/screenshots/vscode-sekmeler.png)

![VS Code: paneldeki kod bloğu Editöre ekle ile soldaki dosyaya eklenmiş](docs/screenshots/vscode-editore-ekle.png)
- **Alt çubuk:** Bugün kullanılan token, günlük sınır ve kalan kredi. Tıklayınca Playground açılır.
- **Claude Code:** **EVREN: Bu klasörde Claude Code'u EVREN ile kullan** komutu, o klasörde Claude Code'u EVREN modeliyle çalıştırır.

Ayarlar (VS Code ayarlarında `evrenPlayground` aratın):

![VS Code ayarlarında EVREN](docs/screenshots/vscode-ayarlar.png)

| Ayar | Varsayılan | Açıklama |
|---|---|---|
| `evrenPlayground.thinking` | Model varsayılanı | Sohbet ve ajan modunda düşünme: model varsayılanı, açık ya da kapalı |
| `evrenPlayground.reasoningEffort` | boş | Düşünme eforu; modelin desteklemediği değer gönderilmez |
| `evrenPlayground.maxOutputTokens` | 16384 | Yanıt başına en çok çıktı token'ı; modelin sınırını aşamaz |
| `evrenPlayground.statusBar` | açık | Alt çubuktaki kota ve kredi göstergesi |

Sürüm geçmişi: [CHANGELOG.md](CHANGELOG.md).

## Neden yerel sunucu?

EVREN API tarayıcı isteklerine (CORS) yalnızca birkaç kaynaktan izin veriyor. Bu yüzden GitHub Pages gibi bir adreste duran bir sayfa API'yi doğrudan çağıramaz.

Uygulama bu nedenle küçük bir yerel sunucuyla gelir. Sunucu iki iş yapar:
- arayüzü sunar
- `/evren/v1/*` isteklerini `https://evren-llmapi.ssyz.org.tr/v1/*` adresine iletir

Sunucu yalnızca Node.js'in yerleşik modüllerini kullanır, ek paket indirmez.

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
- **Fiyat ve kota (12.12.2026):** Ücretsiz dönem 1 Aralık 2026'da bitti; istekler hesabın kredisinden (CR) düşüyor.
  - `/v1/models` fiyatları token başınadır.
  - **Hafta içi 09:00–18:00 (TSİ) arası fiyat 2 katıdır** (`pricing.peak`). Uygulama bu kuralı okur: tahmini maliyete çarpanı ekler, yoğun saatte bunu yazma kutusunda ve model kartında belirtir.
  - Yoğun saat dışında tahsilat liste fiyatına eşit ölçüldü. Tahsilat 0,0001 CR'ye yuvarlanıyor.

  1 milyon token için liste fiyatı (yoğun saatte 2 katı):

  | Model | Girdi | Önbellekli girdi | Çıktı |
  |---|---|---|---|
  | `deepseek-v4.1-flash` | 0,57 CR | 0,01 CR | 2,27 CR |
  | `qwen3.8-flash-next` | 0,57 CR | 0,06 CR | 1,78 CR |
  | `gemma-4-31b` | 0,38 CR | 0,05 CR | 1,29 CR |
  | `glm-5.3` | 5,29 CR | 0,98 CR | 16,64 CR |

  Günlük token sınırı hesap başınadır ve her gün 03:00'te (TSİ) sıfırlanır; bizim hesapta 25 milyon token, 5 dakikalık pencerede 2,5 milyon. Kalan kredi ve kota: `/v1/quota`.

## Yol haritası

- [ ] Responses API ile sunucu tarafı geçmiş (`previous_response_id`)
- [ ] Embedding ve yeniden sıralama (rerank) modelleri için ekran
- [ ] Karşılaştırmada sütun başına ayrı ayar
- [ ] Barındırılan sürüm için EVREN'den CORS izni istemek

## Lisans

Ücretsiz kullanım lisansı: [LICENSE](LICENSE). Kişisel, akademik ve ticari işlerde ücretsiz kullanılabilir; kopyalanıp yeniden dağıtılamaz. Tarayıcı uygulamasının 1.4.0, eklentinin 0.3.0 ve önceki sürümleri MIT lisanslıdır.

Hata ve önerilerinizi [Issues](https://github.com/RsGoksel/evren-playground/issues) bölümüne yazabilirsiniz.
