# Kurulum

EVREN Playground'u iki yoldan kullanabilirsiniz:

| Yol | Ne zaman | Gereken |
|---|---|---|
| [Tarayıcı uygulaması](#1-tarayıcı-uygulaması) | Sohbet, karşılaştırma, OCR ve ses için ayrı bir pencerede | Node.js 20 veya üzeri |
| [VS Code eklentisi](#2-vs-code-eklentisi) | Kod yazarken, EVREN modellerini VS Code sohbetinde ve ajan modunda kullanmak için | VS Code 1.104 veya üzeri |

İkisi için de bir EVREN API anahtarı gerekir. Önce onu alın.

## 0. EVREN API anahtarı almak

1. [evren.ssyz.org.tr](https://evren.ssyz.org.tr) adresinde e-Devlet ile giriş yapın.
2. [API anahtarları](https://evren.ssyz.org.tr/api-keys) sayfasında **yeni anahtar** oluşturun. Sınıf olarak **LLM Çıkarım**'ı seçin.
3. Anahtarı kopyalayın. Anahtar yalnızca oluşturulduğu anda gösterilir; bir yere kaydedin.

Anahtar kişiseldir. EVREN'in kullanım şartları anahtarın başkasıyla paylaşılmasına izin vermez. Anahtarı koda, repoya ya da ekran görüntüsüne koymayın.

İlk kullanımda EVREN kullanım şartlarını kabul etmeniz gerekir. Şartlar kabul edilmemişse uygulama şart metnini gösterir ve oradan kabul edebilirsiniz.

## 1. Tarayıcı uygulaması

### Tek komutla çalıştırma

[Node.js](https://nodejs.org/) 20 veya üzeri kurulu olmalı. Terminalde:

```bash
npx https://github.com/RsGoksel/evren-playground/releases/latest/download/evren-playground.tgz
```

- Komut son sürümü GitHub'dan indirir, yerel sunucuyu başlatır ve tarayıcıda `http://localhost:5173` adresini açar.
- Port doluysa sıradaki boş portu kullanır.
- Seçenekler: `--port 6000` (başka port), `--no-open` (tarayıcıyı açma).
- Durdurmak için terminalde `Ctrl+C`.
- Güncellemek için aynı komutu yeniden çalıştırın; her seferinde son sürüm iner.

### Anahtarı girmek

Uygulama ilk açılışta anahtar ister:

![Giriş ekranı: EVREN API anahtarı alanı](docs/screenshots/giris.png)

- Anahtarı **EVREN API anahtarı** alanına yapıştırıp **Bağlan**'a basın. Anahtar doğrulanır ve model listesi gelir.
- **Bu tarayıcıda hatırla** işaretliyse anahtar bu tarayıcıda kalır. İşaretli değilse yalnızca açık sekmede durur; sekme kapanınca silinir.
- Anahtarı değiştirmek için üst çubuğun sağındaki **anahtar** düğmesine basın.
- Anahtar yalnızca bu bilgisayardaki yerel sunucuya, oradan da yalnızca EVREN'e gider. Hiçbir dosyaya ya da loga yazılmaz.

### Kaynaktan çalıştırma

```bash
git clone https://github.com/RsGoksel/evren-playground.git
cd evren-playground
npm install
npm run build
npm start
```

- Geliştirme modu (anında yenileme): `npm run dev`
- Testler: `npm test`
- Tip denetimi: `npm run typecheck`

## 2. VS Code eklentisi

### Kurulum

Üç yoldan biri:

- **Marketten:** [EVREN Playground, Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=KadirGkselGndz.evren-playground) sayfasında **Install**'a basın. Ya da VS Code'da Eklentiler görünümünde (`Cmd+Shift+X` / `Ctrl+Shift+X`) **EVREN Playground** aratın.
- **Komutla:**
  ```bash
  code --install-extension KadirGkselGndz.evren-playground
  ```
- **Dosyadan (VSIX):** [GitHub sürümleri](https://github.com/RsGoksel/evren-playground/releases) sayfasından `evren-playground-x.y.z.vsix` dosyasını indirin. VS Code'da Eklentiler görünümünün sağ üstündeki **⋯** menüsünden **VSIX'ten yükle**'yi seçin.

### Anahtarı girmek

Komut paletini açın (`Cmd+Shift+P` / `Ctrl+Shift+P`) ve **EVREN: API anahtarını ayarla** komutunu çalıştırın:

![VS Code'da API anahtarı giriş kutusu](docs/screenshots/vscode-anahtar.png)

- Anahtar doğrulanır ve VS Code'un güvenli deposunda saklanır: macOS'ta Anahtar Zinciri, Windows'ta Kimlik Bilgisi Yöneticisi. Bir kez girmeniz yeter.
- Silmek için: **EVREN: API anahtarını sil**.
- Güvenli depoda anahtar yoksa eklenti sırayla şunlara bakar:
  1. `EVREN_API_KEY` ortam değişkeni
  2. `~/.config/evren/anahtar` dosyası

  Bu dosyayı Claude Code komutu da kullanır.

### Modelleri VS Code sohbetinde açmak

1. Sohbet görünümünü açın.
2. Model seçiciden **Modelleri yönet**'e girin.
3. Listeden **EVREN**'i seçip kullanmak istediğiniz modelleri işaretleyin.

EVREN modelleri sohbet ve ajan modunda kullanılabilir. Model seçicide her modelin 1 milyon girdi token'ı için gerçek fiyatı yazar.

### Claude Code'u EVREN ile kullanmak (macOS ve Linux)

Bir proje klasörü açıkken **EVREN: Bu klasörde Claude Code'u EVREN ile kullan** komutunu çalıştırın ve bir model seçin. Önerilen model `deepseek-v4.1-flash`: 1M bağlamlı ve girdi fiyatı düşük.

- Komut, klasördeki `.claude/settings.local.json` dosyasına EVREN ayarlarını yazar. Bu dosya kişiseldir ve git'e girmez.
- O klasörde Claude Code, Anthropic yerine EVREN modeliyle çalışır; başka klasörler etkilenmez.
- Geri almak için o dosyadan `apiKeyHelper` ve `env` satırlarını silin.

## Sorun giderme

| Belirti | Neden ve çözüm |
|---|---|
| `Anahtar reddedildi` (401) | Anahtar yanlış ya da silinmiş. Yeni anahtar oluşturup tekrar girin. |
| `Kullanım şartları kabul edilmeden yanıt vermiyor` (403) | Açılan pencereden şartları okuyup kabul edin. |
| `Model şu an dolu` (503) | Modelin eşzamanlı kapasitesi dolmuş. Birkaç saniye sonra yeniden deneyin ya da başka model seçin. |
| `Kota ya da hız sınırına ulaşıldı` (429) | Günlük token sınırı doldu (her gün 03:00'te sıfırlanır) ya da 5 dakikalık pencere aşıldı. Üst çubuktaki göstergelerden takip edebilirsiniz. |
| `npx` komutunda port hatası | `--port 6000` ile başka bir port verin. |
| VS Code panelinde mikrofon kaydı çalışmıyor | VS Code panelleri mikrofona erişemez. Yazıya dökmek için ses dosyası yükleyin ya da tarayıcı uygulamasını kullanın. |
