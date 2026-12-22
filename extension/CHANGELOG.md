# Değişiklikler

## 0.3.1

- Model seçicideki fiyat liste fiyatıdır. Yoğun saat kuralı (hafta içi 09:00–18:00 TSİ, 2 kat) modelin ipucunda yazar. 0.3.0 ve öncesi fiyatı her zaman 2 katı gösteriyordu.
- Playground paneli tahmini maliyete yoğun saat çarpanını ekler.
- **Lisans:** Bu sürümden itibaren ücretsiz kullanım lisansı. 0.3.0 ve öncesi MIT lisanslı kalır.

## 0.3.0

- **Birden çok sekme:** Playground açıkken sağ üstteki EVREN simgesi kaybolmuyor; tıklayınca yeni bir Playground sekmesi açıyor. Yeni komut: **EVREN: Yeni Playground sekmesi**.
  - Sekmeler aynı sohbet geçmişini paylaşır. Bir sekmenin kaydı, öbür sekmede o arada açılan sohbetleri silmez; silinen sohbet geri gelmez.
- Playground'da **+ menüsü**: görsel ya da kod/metin dosyası ekleme, **ön istem**, **sohbeti sıkıştırma** (`/sıkıştır`, `/compact`). Ayrıntı: [CHANGELOG, sürüm 1.4](https://github.com/RsGoksel/evren-playground/blob/main/CHANGELOG.md).

## 0.2.1

- **Editöre ekle:** Playground'daki kod bloklarında yeni düğme. Kod, en son çalıştığınız dosyada imlecin olduğu yere eklenir; seçili metin varsa onun yerine geçer. Panel dosyanın üstünü kapatıyorsa dosya yeniden öne gelir.
- **Kalıcı geçmiş:** Paneldeki sohbetler ve ayarlar VS Code'un eklenti deposuna da yazılır; VS Code kapanıp açılınca kaybolmaz. API anahtarı bu depoya yazılmaz.
- Dar panelde yazma kutusunun araç satırı ve üst çubuk taşmıyor.
- Model kartında fiyat 1 milyon token başına okunur biçimde.
- Market sayfası: VS Code ekran görüntüleri ve kurulum kılavuzu bağlantısı.
- Eklenti adı "EVREN Playground" oldu.

## 0.2.0

- Yeni logo: EVREN-Hilal (market, başlık çubuğu, Playground).
- Playground'da Claude Code düzeninde yazma kutusu: model seçici, düşünme anahtarı, bağlam doluluk halkası, `/` komutları (`/yeni`, `/model`, `/düşünme`, `/sistem`, `/kod`, `/indir`, `/karşılaştır`), boş kutuda ↑ ile önceki mesajlar, Esc ile durdurma.
- Hilal ve yıldızlı gönder tuşu, mavi çerçeveli yazma kutusu ve renk dokunuşları.
- Sol kenar çubuğu gizlenebiliyor.

## 0.1.2

- Anahtar ayarlı değilse `~/.config/evren/anahtar` dosyası da okunur; anahtar bir kez bulununca bir daha sorulmaz.
- Anahtarın nereden alındığı ve kaydetme hataları EVREN çıktı kanalına yazılır (anahtarın kendisi yazılmaz).

## 0.1.1

- Editörün sağ üstündeki başlık çubuğuna EVREN simgesi eklendi; tıklayınca Playground açılır.

## 0.1.0

İlk sürüm.

- EVREN sohbet modelleri VS Code sohbetinde ve ajan modunda: araç çağırma, görsel girdisi (görsel alan modellerde), düşünme ve efor ayarı.
- Playground paneli: sohbet, model karşılaştırma, OCR, seslendirme ve yazıya dökme.
- Alt çubukta günlük token kullanımı ve kalan kredi.
- "Bu klasörde Claude Code'u EVREN ile kullan" komutu (macOS ve Linux).
- Anahtar VS Code'un güvenli deposunda saklanır; Playground paneli anahtarı hiç görmez.
