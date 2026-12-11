# EVREN Playground

EVREN'in yapay zekâ modellerini VS Code'dan kullanın:
- Sohbet ve ajan modunda kod yazdırın.
- Playground panelinde modelleri yan yana karşılaştırın.
- Görselden metin çıkarın, metni seslendirin, ses kaydını yazıya dökün.

Günlük token kullanımınız ve kalan krediniz alt çubukta görünür.

> Resmi olmayan, açık kaynaklı bir topluluk eklentisidir. EVREN ve Savunma Sanayii Başkanlığı ile bağlantısı yoktur.

![VS Code: solda dosya, sağda EVREN Playground paneli, alt çubukta kota](https://raw.githubusercontent.com/RsGoksel/evren-playground/main/docs/screenshots/vscode-panel.png)

## Başlarken

1. [evren.ssyz.org.tr/api-keys](https://evren.ssyz.org.tr/api-keys) sayfasında **LLM Çıkarım** sınıfında bir API anahtarı oluşturun.
2. Komut paletinde (`Cmd+Shift+P` ya da `Ctrl+Shift+P`) **EVREN: API anahtarını ayarla** komutunu çalıştırıp anahtarı yapıştırın. Anahtar VS Code'un güvenli deposunda saklanır; bir kez girmeniz yeter.

   ![EVREN API anahtarı giriş kutusu](https://raw.githubusercontent.com/RsGoksel/evren-playground/main/docs/screenshots/vscode-anahtar.png)

3. Sohbet görünümünde model seçiciyi açın. **Modelleri yönet** bölümünde **EVREN**'i seçip modelleri işaretleyin.
4. EVREN Playground'u açmak için editörün sağ üstündeki EVREN simgesine ya da alt çubuktaki EVREN göstergesine tıklayın. Playground açıkken aynı simge yeni bir sekme açar.

Ayrıntılı kurulum ve sorun giderme: [SETUP.md](https://github.com/RsGoksel/evren-playground/blob/main/SETUP.md).

## Özellikler

### Sohbet ve ajan modu

EVREN sohbet modelleri (`deepseek-v4.1-flash`, `glm-5.3`, `qwen3.8-flash-next`, `gemma-4-31b` ve diğerleri) VS Code'un model seçicisinde görünür.
- **Ajan modu:** Modeller dosya okuyup düzenleyebilir ve terminal komutu çalıştırabilir (araç çağırma).
- **Görsel girdisi:** Görsel alan modellere ekran görüntüsü gönderebilirsiniz.
- **Fiyat:** Model seçicide her modelin 1 milyon girdi token'ı için gerçek fiyatı yazar.
- **Düşünme ve efor:** Ayarlardan açılıp kapatılır. Bir modelin desteklemediği ayar o modele gönderilmez.

### Playground paneli

**EVREN: Playground'u aç** ya da alt çubuktaki EVREN göstergesine tıklayın. Panelde EVREN Playground'un tamamı var:
- **Sohbet:** Her parametre görünür.
- **Modelleri karşılaştır:** Aynı istem 2–4 modele gider. İlk tokene kadar bekleme ve yazma süresi ortak bir zaman ekseninde görünür.
- **OCR ve ses:** Görsel ya da PDF'ten metin çıkarma, dört Türkçe sesle seslendirme, ses dosyasını yazıya dökme.
- **Editöre ekle:** Her kod bloğunun üstündeki düğme, kodu en son çalıştığınız dosyada imlecin olduğu yere ekler. Seçili metin varsa onun yerine geçer.
- **Kalıcı geçmiş:** Sohbetler ve ayarlar VS Code kapanıp açılınca da kalır.
- **Birden çok sekme:** Playground açıkken sağ üstteki EVREN simgesi yeni sekme açar. Sekmeler aynı geçmişi paylaşır.
- **+ menüsü:** Görsel ya da kod/metin dosyası ekleme, ön istem, sohbeti sıkıştırma.
- **Ön istem:** Kendinizi bir kez tanıtın; her sohbette sistem talimatından önce modele gider.
- **Sohbeti sıkıştır (`/sıkıştır`, `/compact`):** Uzun sohbeti özetler, bundan sonra modele eski mesajlar yerine özet gider. Geri alınabilir.

![İki Playground sekmesi ve sağ üstte EVREN simgesi](https://raw.githubusercontent.com/RsGoksel/evren-playground/main/docs/screenshots/vscode-sekmeler.png)

![Paneldeki kod bloğu Editöre ekle ile soldaki dosyaya eklenmiş](https://raw.githubusercontent.com/RsGoksel/evren-playground/main/docs/screenshots/vscode-editore-ekle.png)

### Kota ve kredi göstergesi

Alt çubukta bugün kullanılan token, günlük sınır ve kalan kredi yazar. Günlük kullanım yüzde 90'ı geçince gösterge sarıya döner.

### Claude Code'u EVREN ile kullanma

**EVREN: Bu klasörde Claude Code'u EVREN ile kullan** komutu, açık klasördeki `.claude/settings.local.json` dosyasına EVREN ayarlarını yazar.
- O klasörde Claude Code, Anthropic yerine seçtiğiniz EVREN modeliyle çalışır. Diğer klasörler etkilenmez.
- Anahtar ayar dosyasına yazılmaz; Claude Code onu `~/.config/evren/anahtar` dosyasından okur.
- Şimdilik yalnızca macOS ve Linux'ta çalışır.

## Ayarlar

VS Code ayarlarında `evrenPlayground` aratın.

![VS Code ayarlarında EVREN](https://raw.githubusercontent.com/RsGoksel/evren-playground/main/docs/screenshots/vscode-ayarlar.png)

| Ayar | Varsayılan | Açıklama |
|---|---|---|
| `evrenPlayground.thinking` | `default` | Düşünme: model varsayılanı, açık ya da kapalı |
| `evrenPlayground.reasoningEffort` | boş | Düşünme eforu (`none` … `max`); modelin desteklemediği değer gönderilmez |
| `evrenPlayground.maxOutputTokens` | `16384` | Yanıt başına en çok çıktı token'ı; modelin sınırını aşamaz |
| `evrenPlayground.statusBar` | `true` | Alt çubuk göstergesi |

## Maliyet

EVREN, 1 Aralık 2026'dan beri istek başına hesabınızın kredisinden (CR) düşüyor. 10 Aralık 2026'da yapılan ölçümde tahsilat, `/v1/models`'te yazan liste fiyatının **2 katı** çıktı; model seçicideki fiyatlar bu oranla gösterilir.

Ajan modu her adımda bütün konuşmayı yeniden gönderir; bu yüzden asıl maliyeti girdi fiyatı belirler. 1 milyon girdi token'ı `deepseek-v4.1-flash`'ta 1,13 CR, `glm-5.3`'te 10,59 CR tutuyor.

## Gizlilik

- Anahtar VS Code'un güvenli deposunda (SecretStorage) saklanır.
- Playground paneli anahtarı hiç görmez; istekler eklenti üzerinden yalnızca `evren-llmapi.ssyz.org.tr` adresine gider.
- Panelin sohbet geçmişi ve ön istem yalnızca bu bilgisayarda, VS Code'un eklenti deposunda tutulur. Anahtar bu depoya yazılmaz.
- Eklenti telemetri toplamaz.

## Bilinen sınırlar

- Playground panelinde mikrofonla kayıt çalışmayabilir; yazıya dökmek için ses dosyası yükleyin.
- Claude Code komutu Windows'ta henüz çalışmıyor.

## Kaynak ve teşekkür

- Kaynak kodu: [github.com/RsGoksel/evren-playground](https://github.com/RsGoksel/evren-playground). Hata ve önerilerinizi Issues bölümüne yazabilirsiniz.
- Fikir için Fehmi Çitiloğlu'nun [Evren Provider](https://marketplace.visualstudio.com/items?itemName=FehmiCitiloglu.evren-provider) eklentisine teşekkürler.

Lisans: MIT
