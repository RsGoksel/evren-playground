# Değişiklikler

VS Code eklentisinin değişiklikleri: [extension/CHANGELOG.md](extension/CHANGELOG.md).

## Sürüm 1.4.1

- **Yoğun saat:** Tahmini maliyet EVREN'in fiyat kuralını (`pricing.peak`) okur: hafta içi 09:00–18:00 (TSİ) arası fiyat 2 katı. Yoğun saatte yazma kutusunda ve model kartında belirtilir.
  - Önceki sürümler tahsilatın her zaman liste fiyatının 2 katı olduğunu varsayıyordu. 10.12.2026 ölçümü yoğun saate denk gelmişti; yoğun saat dışında tahsilat liste fiyatına eşit.
- Gerçek tahsilattan öğrenilen fiyat oranı önbellekli girdiyi hesaba katar. Eski (yoğun saat çarpanı karışmış) oran sıfırlandı.
- **Lisans:** Bu sürümden itibaren ücretsiz kullanım lisansı ([LICENSE](LICENSE)). 1.4.0 ve öncesi MIT lisanslı kalır.

## Sürüm 1.4

- **+ menüsü** (Claude'daki gibi): Bilgisayardan yükle, Ön istem, Sohbeti sıkıştır.
- **Metin dosyası ekleme:** Kod, Markdown, CSV, JSON… mesajın sonuna kod bloğu olarak gider; mesajda dosya adıyla görünür. Dosya başına 200 KB, mesaj başına 10 dosya.
- **Ön istem:** Bütün sohbetlerde ve karşılaştırmada sistem talimatından önce giden kişisel bilgi ya da tercih. `/önistem`.
- **Sohbeti sıkıştır** (`/sıkıştır`, `/compact`):
  - Model konuşmayı özetler; bundan sonra modele eski mesajlar yerine özet gider (sistem talimatının sonunda).
  - Eski mesajlar silinmez, kapalı bir bölümde durur. **Geri al** ile özet kaldırılır.
  - `/sıkıştır <odak>` ile özette neyin korunacağı söylenebilir.
  - Özetleme isteğinde düşünme kapalı; ön istem ve sistem talimatı gönderilmez (özete kopyalanmasınlar diye).
  - Bağlam yüzde 80'i geçince yazma kutusunun üstünde sıkıştırma önerisi.

## Sürüm 1.3.1

- Model kartında fiyat, 1 milyon token başına girdi / çıktı olarak okunur biçimde yazar.
- Dar ekranlarda (VS Code paneli, telefon) yazma kutusunun araç satırı ve üst çubuk taşmaz.
- VS Code panelinde kod bloklarında **Editöre ekle** düğmesi (yalnız eklentide görünür).

## Sürüm 1.3

- **Yeni logo:** EVREN-Hilal ([docs/brand](docs/brand/)).
- **Claude Code düzeninde yazma kutusu:**
  - Araç satırında görsel ekleme, model seçici, düşünme anahtarı, bağlam doluluk halkası ve tahmini maliyet var.
  - `/` ile komutlar: `/yeni`, `/model`, `/düşünme`, `/sistem`, `/kod`, `/indir`, `/karşılaştır`.
  - Boş kutuda ↑ ile önceki mesajlar geri gelir; yanıt yazılırken Esc durdurur.
- **Hilal ve yıldızlı gönder tuşu, mavi çerçeveli yazma kutusu,** seçili menülerde ve mesaj balonlarında renk.
- **Sol kenar çubuğu gizlenebilir** (üst çubuğun solundaki düğme).

## Sürüm 1.2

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

## Sürüm 1.1

- **Görsel ekleme her modelde açık:**
  - Görseller düğmeyle eklenebilir, yapıştırılabilir ya da sürüklenip bırakılabilir.
  - Seçili model görsel almıyorsa uygulama bunu söyler ve tek tıkla görsel destekleyen bir modele geçirir.
- **Görseller kalıcı:** IndexedDB'de saklanır; sayfa yenilense de sohbette kalır.
- **Büyük görseller küçültülür:** Uzun kenarı 2048 pikseli aşan ya da 4 MB'tan büyük görseller tarayıcıda küçültülür. Küçük görseller olduğu gibi gönderilir; ince yazılar bozulmaz.
- **Kod blokları:** Dil etiketi, "Kopyala" düğmesi, sık kullanılan 21 dil için sözdizimi renklendirmesi ve dil belirtilmemiş bloklarda otomatik tanıma.
- **Daha hızlı açılış:** Markdown ve renklendirme ayrı bir parçada, sayfa açıldıktan sonra yüklenir.

## Sürüm 1.0

- **Bütün EVREN sohbet modelleri:** Liste ve yetenekler canlı olarak `/v1/models` adresinden gelir. Her modelin bağlam penceresi, en büyük çıktısı, görsel desteği, düşünme ve efor seviyeleri ile fiyatı görünür.
- **Parametre paneli:** Sıcaklık, top-p, top-k, varlık ve sıklık cezası, çıktı sınırı, seed, durdurma dizileri, düşünme modu ve efor.
- **Yalnızca desteklenen parametreler gönderilir.** Modelin desteklemediği bir ayar devre dışı görünür ve istekte gönderilmez.
- **Bağlam ölçeri:** Sistem talimatı, geçmiş, taslak ve yanıt bütçesinin modelin penceresinde ne kadar yer tuttuğunu gösterir.
- **Akışlı yanıt:** Düşünme metni ayrı ve katlanabilir bir blokta görünür. Her yanıtın altında token sayıları, ilk token süresi ve hız yazar.
- **Canlı kota:** Günlük token, 5 dakikalık pencere, kredi bakiyesi ve eşzamanlı istek sınırı üst çubukta görünür.
- **Kullanım şartları akışı:** Şartları kabul etmemiş bir hesap için metin uygulama içinde gösterilir ve kabul edilebilir.
- **Kodu al:** Geçerli istek curl, Python (`openai` SDK) veya JavaScript koduna çevrilir. Anahtar koda yazılmaz.
- **Kayıt ve tema:** Sohbetler ve ayarlar yalnızca bu tarayıcıda saklanır. Açık ve koyu tema.
